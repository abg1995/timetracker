"use client";
import { Document, Page, Text, View } from "@react-pdf/renderer";
import { reportTasks, duration } from "../lib/reportTasks";

import Letterhead, { type HeaderProps } from "./Letterhead";
type Entry = {
  project_id: string | null;
  task: string;
  duration_ms: number | null;
  projects: {name: string} | null;
};

export default function ReportPDF({ entries, dateFrom, dateTo, english, o, img }: HeaderProps & {
  entries: Entry[];
  english: boolean;
  dateFrom: string;
  dateTo: string;
}) {
  const title = english ? "Time summary" : "Resumen de horas";
  const projects = reportTasks(entries, english ? "No project" : "Sin proyecto");
  const total = projects.reduce((sum,p)=>sum+p.ms,0);
  return <Document title={title} language={english ? "en-GB" : "es-ES"}>
    <Page size="A4" style={{padding:42,paddingBottom:62,fontFamily:"Helvetica",color:"#103b50",fontSize:10}}>
      <Letterhead o={o} img={img} />
      <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingBottom:18,borderBottom:"2 solid #b79a60"}}>
        <View><Text style={{fontSize:24,fontFamily:"Helvetica-Bold"}}>{title}</Text>
          <Text style={{marginTop:7,color:"#466273"}}>{dateFrom} – {dateTo}</Text></View>
        <View style={{textAlign:"right"}}><Text style={{fontSize:9,letterSpacing:1}}>{english ? "TOTAL HOURS" : "HORAS TOTALES"}</Text>
          <Text style={{fontSize:21,marginTop:5,fontFamily:"Courier-Bold"}}>{duration(total)}</Text></View>
      </View>
      {projects.map((p,i)=><View key={i} style={{marginTop:20}}>
        <View minPresenceAhead={28} wrap={false} style={{flexDirection:"row",backgroundColor:"#103b50",padding:10,color:"white",fontFamily:"Helvetica-Bold"}}>
          <Text style={{flex:1}}>{p.name}</Text><Text style={{fontFamily:"Courier-Bold"}}>{duration(p.ms)}</Text>
        </View>
        {p.tasks.map((t,j)=><View key={j} wrap={false} style={{flexDirection:"row",padding:7,borderBottom:"1 solid #dce5e8"}}>
          <Text style={{flex:1,paddingRight:18}}>{t.title}</Text>
          <Text style={{fontFamily:"Courier"}}>{duration(t.ms)}</Text>
        </View>)}
      </View>)}
      <Text fixed style={{position:"absolute",bottom:30,right:42,fontSize:9,color:"#466273"}} render={({pageNumber,totalPages})=>pageNumber+" / "+totalPages}/>
    </Page>
  </Document>;
}
