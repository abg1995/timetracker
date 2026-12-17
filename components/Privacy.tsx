"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { usePathname } from "next/navigation";

const key="tracker.hideAmounts";
export default function Privacy({children}:{children:ReactNode}){
  const path=usePathname();
  const [hidden,setHidden]=useState(true);
  const [mounted,setMounted]=useState(false);
  useEffect(()=>{
    function read(){
      try{setHidden(localStorage.getItem(key)==="1");}catch{setHidden(true);}
    }
    read();
    setMounted(true);
    window.addEventListener("storage",read);
    return ()=>window.removeEventListener("storage",read);
  },[]);
  const docs=path==="/documents"||path.startsWith("/documents/");
  return <div data-private={hidden?"yes":"no"}>
    <div className="mb-3 flex justify-end">
      <button type="button" disabled={!mounted} aria-pressed={hidden} aria-label="Modo privacidad"
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm hover:bg-muted"
        onClick={()=>{
          try{localStorage.setItem(key,hidden?"0":"1");}catch{}
          setHidden(!hidden);
        }}>
        {hidden?<EyeOff size={17}/>:<Eye size={17}/>}
        {hidden?"Mostrar importes":"Ocultar importes"}
      </button>
    </div>
    {docs&&hidden&&<p className="p-4 rounded-xl border">Documentos ocultos por privacidad.</p>}
    <div className={docs?"financial":""}>{children}</div>
  </div>;
}
