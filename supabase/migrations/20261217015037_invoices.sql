create table public.invoices(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 version integer not null default 1,
 status text not null default 'draft' check(status in ('draft','sent','cancelled')),
 body jsonb not null,
 issued date not null,
 due date not null check(due>=issued),
 number text,
 seq integer,
 source_key text,
 entries uuid[] not null,
 total bigint not null check(total between 1 and 999999999),
 paid bigint not null default 0 check(paid between 0 and total),
 payments jsonb not null default '[]',
 unique(user_id,number)
);
alter table public.invoices enable row level security;
revoke all on public.invoices from public,anon,authenticated;
grant select on public.invoices to authenticated;
create policy own_invoices on public.invoices for select to authenticated using(user_id=(select auth.uid()));

create function public.invoice_action(op text, target uuid, expected integer, payload jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); r public.invoices; item jsonb; ids uuid[]:='{}'; ref text;
 base numeric:=0; tax integer; price bigint; payment bigint; n integer; day_ date;
begin
 if u is null then raise exception 'Inicia sesión'; end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,180));
 if target is not null then
   select * into r from public.invoices where id=target and user_id=u for update;
   if not found or r.version is distinct from expected then raise exception 'Recarga la lista. La factura ha cambiado'; end if;
 elsif op is distinct from 'save' then raise exception 'Falta la factura'; end if;
 if op='save' and (target is null or r.status='draft') then
   tax:=(payload->>'tax')::integer;
   if tax is null or tax not between 0 and 10000 or coalesce(trim(payload->>'client'),'')=''
     or jsonb_typeof(payload->'lines') is distinct from 'array'
     or (payload->>'issued')::date::text is distinct from payload->>'issued'
     or (payload->>'due')::date::text is distinct from payload->>'due'
     then raise exception 'Revisa cliente, fechas e impuesto'; end if;
   if payload->>'source' is not null then
     select case when d.kind='proforma' and d.source like 'QUO-%' then d.source else d.number end into ref
     from public.commercial_documents d where d.user_id=u and d.number=payload->>'source' and not d.trashed
       and (d.kind='proforma' or d.status='accepted');
     if not found then raise exception 'El documento de origen ya no está disponible'; end if;
   end if;
   for item in select value from jsonb_array_elements(payload->'lines') loop
     price:=(item->>'cents')::bigint;
     if price is null or price<=0 or coalesce(trim(item->>'title'),'')='' then raise exception 'Revisa los servicios e importes'; end if;
     if item->>'entry' is not null then
       if (item->>'entry')::uuid=any(ids) or not exists(select from public.time_entries e where
         e.id=(item->>'entry')::uuid and e.user_id=u and e.trash_id is null
         and e.duration_ms=(item->>'ms')::bigint and e.rate_cents=(item->>'rate')::integer
         and round(e.duration_ms::numeric*e.rate_cents/3600000)=price)
       then raise exception 'Sesión modificada o repetida. Vuelve a importarla'; end if;
       ids:=array_append(ids,(item->>'entry')::uuid);
     end if;
     base:=base+price;
   end loop;
   if exists(select from public.invoices i where i.user_id=u and i.id is distinct from target
     and i.status<>'cancelled' and (i.entries && ids or i.source_key=ref))
   then raise exception 'Ya existe una factura o borrador con ese origen o sesión'; end if;
   base:=base+round(base*tax/10000);
   if base not between 1 and 999999999 then raise exception 'Revisa el total de la factura'; end if;
   if target is null then
     insert into public.invoices(user_id,body,issued,due,total,entries,source_key)
     values(u,payload,(payload->>'issued')::date,(payload->>'due')::date,base,ids,ref) returning id into target;
   else
     update public.invoices set body=payload,issued=(payload->>'issued')::date,due=(payload->>'due')::date,
       total=base,entries=ids,source_key=ref,version=version+1 where id=target;
   end if;
 elsif op='issue' and r.status='draft' then
   select coalesce(max(seq),0)+1 into n from public.invoices where user_id=u and extract(year from issued)=extract(year from r.issued);
   update public.invoices set seq=n,number='INV-'||to_char(r.issued,'YYYY')||'-'||lpad(n::text,greatest(3,length(n::text)),'0'),
      status='sent',version=version+1 where id=target;
 elsif op='pay' and r.status='sent' then
   payment:=(payload->>'cents')::bigint;
   day_:=(payload->>'day')::date;
   if day_ is null or payment is null or payment<=0 or payment>r.total-r.paid then raise exception 'Revisa la fecha y el saldo pendiente'; end if;
   update public.invoices set paid=paid+payment,payments=payments||jsonb_build_array(jsonb_build_object('day',day_,'cents',payment)),
     version=version+1 where id=target;
 elsif op='cancel' and r.paid=0 and r.status<>'cancelled' then
   update public.invoices set status='cancelled',version=version+1 where id=target;
 else raise exception 'Operación no disponible'; end if;
 return target;
end $$;
revoke all on function public.invoice_action(text,uuid,integer,jsonb) from public,anon;
grant execute on function public.invoice_action(text,uuid,integer,jsonb) to authenticated;
