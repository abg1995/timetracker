"use client";
import { Document, Page, Text, View, Image, pdf } from "@react-pdf/renderer";
import { createClient } from "@/utils/supabase/client";
import { amount, summarize } from "@/lib/billing";
import { quote, type Job } from "@/lib/budget";
import { profile } from "./BusinessProfile";

type Row = {task:string; duration_ms:number; rate_cents:number|null; start_time:string};
export async function logo(){
  const image=new window.Image();
  image.src="/emblema.webp";
  await image.decode();
  const canvas=document.createElement("canvas");
  canvas.width=image.naturalWidth;
  canvas.height=image.naturalHeight;
  canvas.getContext("2d")!.drawImage(image,0,0);
  return canvas.toDataURL("image/png");
}
export async function download(p:Job,kind:"report"|"quote"|"proforma",english:boolean,timeZone?:string,saved?:{number:string;issued:string;owner:Awaited<ReturnType<typeof profile>>}){
  const report=kind==="report";
  const proforma=kind==="proforma";
  const locale=english?"en-GB":"es-ES";
  const currency=new Intl.NumberFormat(locale,{style:"currency",currency:"EUR"});
  const money=(cents:number)=>currency.format(cents/100);
  const hours=(ms:number)=>(ms/3600000).toLocaleString(locale,{maximumFractionDigits:2})+" h";
  const owner=saved?.owner ?? await profile();
  const image=owner.emblem?await logo():null;
  const rows:Row[]=[];
  const db=createClient();
  if(report) for(;;){
    const {data,error}=await db.from("time_entries").select("task,start_time,duration_ms,rate_cents")
      .eq("user_id",owner.user_id).eq("project_id",p.id).is("trash_id",null)
      .order("start_time").order("id").range(rows.length,rows.length+499);
    if(error)throw error;
    if(!data.length)break;
    rows.push(...data);
  }
  const totals=summarize(rows);
  const date=(d:Date)=>d.toLocaleDateString(locale,{timeZone,day:"numeric",month:"short",year:"numeric"});
  const title=english?(report?"Time report":proforma?"Pro forma invoice":"Quotation"):
    (report?"Informe de horas":proforma?"Factura proforma":"Presupuesto");
  const totalLabel=english?(report?"Value of work":p.fixed_cents?"Total price":"Estimated total"):
    (report?"Valor del trabajo":p.fixed_cents?"Precio total":"Total estimado");
  const blob=await pdf(<Document title={title+" · "+p.name}>
    <Page size="A4" style={{padding:42,paddingBottom:65,color:"#063B50",fontSize:11}}>
      <View style={{flexDirection:"row",alignItems:"center",borderBottom:"2 solid #B99A59",paddingBottom:14}}>
        {image&&<Image src={image} style={{width:76,height:76,marginRight:16}}/>}
        <View style={{flex:1}}>
          <Text style={{fontSize:21,fontFamily:"Times-Bold"}}>{owner.full_name}</Text>
          <Text>{owner.brand}</Text>
          <Text style={{fontSize:9}}>{[owner.email,owner.phone,owner.website].filter(Boolean).join("  ·  ")}</Text>
        </View>
      </View>
      <Text style={{fontSize:24,marginTop:20,marginBottom:8}}>{title}</Text>
      <Text>{[saved?.number,date(saved?new Date(saved.issued+"T12:00:00Z"):new Date()),p.clients?.name].filter(Boolean).join("  ·  ")}</Text>
      <Text style={{fontSize:16,marginVertical:12}}>{p.name}</Text>
      {report?<View>
        <Text style={{marginBottom:12}}>{english?"Entire project":"Todo el proyecto"}  ·  {hours(totals.billed)} {english?"billable":"facturables"}  ·  {hours(totals.free)} {english?"non-billable":"no facturables"}</Text>
        {rows.map((r,i)=><View key={i} wrap={false} style={{flexDirection:"row",fontSize:9,paddingVertical:6,borderBottom:"1 solid #dde6e7"}}>
          <Text style={{width:80}}>{date(new Date(r.start_time))}</Text>
          <Text style={{flex:1}}>{r.task}</Text>
          <Text style={{width:60,textAlign:"right"}}>{hours(r.duration_ms)}</Text>
          <Text style={{width:85,textAlign:"right"}}>{r.rate_cents?money(r.rate_cents)+"/h":english?"Non-billable":"No facturable"}</Text>
          <Text style={{width:80,textAlign:"right"}}>{money(amount(r))}</Text>
        </View>)}
      </View>:<View>
        <Text style={{marginBottom:14}}>{p.scope_text||""}</Text>
        <Text>{p.fixed_cents?(english?"Fixed price":"Precio cerrado"):hours(p.hour_units!*36000)+" × "+money(p.rate_cents!)+"/h"}</Text>
      </View>}
      <Text wrap={false} style={{marginTop:18,backgroundColor:"#063B50",color:"white",padding:14,fontSize:15}}>
        {totalLabel} · {money(report?totals.cents:quote(p)!)}
      </Text>
      {proforma&&<Text style={{marginTop:14,fontSize:10}}>{english?
        "Pro forma only. Not a tax invoice. Payments received have not been deducted.":
        "Documento proforma sin validez fiscal. No se han descontado los pagos recibidos."}</Text>}
      <Text fixed style={{position:"absolute",bottom:26,right:42,fontSize:9}} render={({pageNumber,totalPages})=>pageNumber+" / "+totalPages}/>
    </Page>
  </Document>).toBlob();
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=saved?saved.number+".pdf":(report?(english?"time-report-":"informe-"):proforma?"proforma-":english?"quotation-":"presupuesto-")+(english?"en-":"es-")+p.name+".pdf";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
