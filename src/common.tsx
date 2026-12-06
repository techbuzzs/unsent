import {choices} from "./types";
import type {Field} from "./types";
import {trackEvent} from "./lib/track";

export const numeric=(key:string,label:string,min=0,max=1e12):Field=>({key,label,kind:"number",min,max});
export const text=(key:string,label:string,maxLength=160):Field=>({key,label,maxLength});
export const select=(key:string,label:string,values:string[]):Field=>({key,label,kind:"select",options:choices(values)});
export const area=(key:string,label:string,maxLength=5000):Field=>({key,label,kind:"area",rows:5,maxLength});
export const check=(key:string,label:string):Field=>({key,label,kind:"check"});
export const cash=(value:number,currency="INR")=>new Intl.NumberFormat(currency==="INR"?"en-IN":"en-US",{style:"currency",currency,maximumFractionDigits:2}).format(value);
export const percent=(value:number)=>Intl.NumberFormat("en",{style:"percent",maximumFractionDigits:2}).format(value);
export const csv=(rows:(number|string)[][])=>rows.map(row=>row.map(value=>{
 const raw=String(value),safe=typeof value==="string"&&/^\s*[=+@\-\t\r]/.test(raw)?"'"+raw:raw;
 return '"'+safe.replaceAll('"','""')+'"';
}).join(",")).join("\r\n");
export const csvBlob=(rows:(number|string)[][])=>new Blob([csv(rows)],{type:"text/csv;charset=utf-8"});
export const html=(s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
export function localDate(date=new Date()){
 return [date.getFullYear(),date.getMonth()+1,date.getDate()].map((n,i)=>String(n).padStart(i===0?4:2,"0")).join("-");
}
export function dateMs(day:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day))throw Error("Use YYYY-MM-DD.");
 const ms=Date.parse(day+"T00:00:00Z");
 if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==day)throw Error("Use a valid date.");
 return ms;
}
export function array<T>(s:string,max:number,accept:(value:unknown)=>boolean):T[]{
 const raw:unknown=JSON.parse(s);
 if(!Array.isArray(raw)||raw.length>max||!raw.every(accept))throw Error("Check the list format and size.");
 return raw as T[];
}
export function canvas(width:number,height:number){
 const node=document.createElement("canvas");node.width=width;node.height=height;
 const ctx=node.getContext("2d");if(!ctx)throw Error("Canvas unavailable.");
 return {node,ctx};
}
export const png=(node:HTMLCanvasElement)=>new Promise<Blob>((resolve,reject)=>node.toBlob(b=>b?resolve(b):reject(Error("PNG encoding unavailable.")),"image/png"));
export function wrap(ctx:CanvasRenderingContext2D,message:string,x:number,y:number,width:number,lineHeight:number,limit:number){
 let line="",count=0;
 for(const word of message.trim().split(/\s+/)){
  if(line&&ctx.measureText(line+" "+word).width>width){ctx.fillText(line,x,y+count*lineHeight,width);count++;line=word;if(count>=limit)return count;}
  else line+=(line?" ":"")+word;
 }
 if(line&&count<limit){ctx.fillText(line,x,y+count*lineHeight,width);count++;}
 return count;
}
export async function receipt(title:string,lines:string[],width=960,height=640){
 const {node,ctx}=canvas(width,height),theme=getComputedStyle(document.documentElement);
 const color=(key:string,fallback:string)=>theme.getPropertyValue(key).trim()||fallback;
 ctx.fillStyle=color("--bg-canvas","#faf7f0");ctx.fillRect(0,0,width,height);
 ctx.fillStyle=color("--accent","#396659");ctx.fillRect(0,0,width,14);
 ctx.fillStyle=color("--text-primary","#1a2328");ctx.font="bold 46px system-ui";
 wrap(ctx,title,48,94,width-96,54,2);
 ctx.font="28px system-ui";
 lines.slice(0,6).forEach((line,i)=>wrap(ctx,line,48,226+i*54,width-96,32,1));
 ctx.font="20px system-ui";ctx.fillText(location.hostname,48,height-46,width-96);
 return png(node);
}
export async function saveBlob(blob:Blob,name:string,share=false){
 const file=new File([blob],name,{type:blob.type});
 if(share&&navigator.canShare?.({files:[file]})){
  try{await navigator.share({files:[file]});trackEvent("share");trackEvent("activate");return;}
  catch(e){if(e instanceof DOMException&&e.name==="AbortError")return;}
 }
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 trackEvent("share");trackEvent("activate");
}
