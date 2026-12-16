import { createClient } from "@/utils/supabase/server";
import { redirect } from "next/navigation";
import TrashList, { type Batch } from "./TrashList";

export default async function TrashPage() {
  const db = await createClient();
  const {data:{user}} = await db.auth.getUser();
  if (!user) redirect("/login");
  const rows: Batch[] = [];
  for (;;) {
    const {data,error} = await db.from("trash_batches").select("id,kind,label,deleted_at")
      .eq("user_id",user.id).order("deleted_at",{ascending:false}).order("id")
      .range(rows.length, rows.length+499);
    if (error) throw error;
    if (!data.length) break;
    rows.push(...data);
  }
  return <TrashList rows={rows}/>;
}
