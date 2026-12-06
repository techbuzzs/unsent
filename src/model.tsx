import {useState} from "react";
import {metric} from "./types";
import type {Inputs,Model} from "./types";
import {array,localDate} from "./common";
import {trackEvent} from "./lib/track";
type Envelope={version:1;kind:"sealed";id:string;salt:string;iv:string;data:string}|{version:1;kind:"plain";id:string;data:string};
type Letter={to:string;day:string;mood:string;body:string};
function vault(v:Inputs){return array<Envelope>(v.vault,35,x=>{
 const a=x as Envelope|null;
 return Boolean(a&&a.version===1&&typeof a.id==="string"&&typeof a.data==="string"&&a.data.length<=50000&&(a.kind==="plain"||a.kind==="sealed"&&typeof a.salt==="string"&&typeof a.iv==="string"));
});}
function toBase64(bytes:Uint8Array){let text="";for(const n of bytes)text+=String.fromCharCode(n);return btoa(text);}
const bytes=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function key(passphrase:string,salt:Uint8Array<ArrayBuffer>){
 const master=await crypto.subtle.importKey("raw",new TextEncoder().encode(passphrase),"PBKDF2",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:310000,hash:"SHA-256"},master,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
const draft=():Letter=>({to:"",day:localDate(),mood:"Reflective",body:""});
function Editor({inputs,update,notify}:{inputs:Inputs;update:(v:Inputs)=>void;notify:(s:string)=>void}){
 const [value,setValue]=useState(draft),[pass,setPass]=useState(""),[opened,setOpened]=useState<Letter>(),[armed,setArmed]=useState(false),[burn,setBurn]=useState(false),[busy,setBusy]=useState(false);
 let entries:Envelope[];try{entries=vault(inputs);}catch{return <p>Invalid stored vault. Restore a compatible backup or reset it.</p>;}
 const change=(key:keyof Letter,next:string)=>{setValue(previous=>({...previous,[key]:next}));setArmed(false);};
 async function seal(encrypted:boolean){
  if(!value.body.trim()||entries.length>=35){notify("Write a letter and keep at most 35 vault entries.");return;}
  if(encrypted&&pass.length<10){notify("Use a passphrase of at least 10 characters.");return;}
  setBusy(true);
  try{
   const id=crypto.randomUUID(),message=JSON.stringify(value);
   let record:Envelope;
   if(encrypted){
    const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
    const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv},await key(pass,salt),new TextEncoder().encode(message));
    record={version:1,kind:"sealed",id,salt:toBase64(salt),iv:toBase64(iv),data:toBase64(new Uint8Array(ciphertext))};
   }else record={version:1,kind:"plain",id,data:message};
   update({vault:JSON.stringify([...entries,record])});
   setValue(draft());setPass("");setArmed(false);notify(encrypted?"Letter sealed.":"Plaintext copy saved.");trackEvent("activate");
  }catch{notify("Save failed. The draft stays open.");}finally{setBusy(false);}
 }
 async function open(entry:Envelope){
  setBusy(true);setOpened(undefined);
  try{
   let message=entry.data;
   if(entry.kind==="sealed"){
    const iv=bytes(entry.iv),salt=bytes(entry.salt);
    if(iv.length!==12||salt.length!==16)throw Error("Invalid envelope");
    const decrypted=await crypto.subtle.decrypt({name:"AES-GCM",iv},await key(pass,salt),bytes(entry.data));
    message=new TextDecoder("utf-8",{fatal:true}).decode(decrypted);
   }
   const decoded=JSON.parse(message) as Letter;
   if(!decoded||![decoded.to,decoded.day,decoded.mood,decoded.body].every(x=>typeof x==="string"))throw Error("Invalid letter");
   setOpened(decoded);setPass("");
  }catch{notify("Could not open this letter. Check the passphrase and backup.");}finally{setBusy(false);}
 }
 return <><section className="bench-label" style={{opacity:burn ? .32 : 1,transition:"opacity 350ms"}}>
  <label className="tool-field">To<input value={value.to} maxLength={120} onChange={e=>change("to",e.target.value)}/></label>
  <label className="tool-field">Date<input type="date" value={value.day} onChange={e=>change("day",e.target.value)}/></label>
  <label className="tool-field">Mood<select value={value.mood} onChange={e=>change("mood",e.target.value)}>{["Reflective","Hopeful","Sad","Relieved","Grateful","Uncertain"].map(x=><option key={x}>{x}</option>)}</select></label>
  <label className="tool-field">Letter<textarea rows={11} maxLength={3500} style={{fontFamily:"Georgia, serif"}} value={value.body} onChange={e=>change("body",e.target.value)}/></label>
  <p>{value.body.trim().split(/\s+/).filter(Boolean).length} words · Unsaved draft</p>
 </section><label className="tool-field">Passphrase<input type="password" autoComplete="off" maxLength={200} value={pass} onChange={e=>setPass(e.target.value)}/></label>
 <div className="tool-actions">
  <button type="button" className="ui-btn-primary" disabled={busy||burn} onClick={()=>void seal(true)}>Seal encrypted letter</button>
  <button type="button" className="button-outline" disabled={busy||burn} onClick={()=>void seal(false)}>Save a plaintext copy</button>
  <button type="button" className="button-outline" disabled={busy||burn||!value.body} onClick={()=>{
   if(!armed){setArmed(true);return;}
   setBurn(true);setValue(draft());setPass("");setArmed(false);notify("Unsaved draft discarded.");setTimeout(()=>setBurn(false),450);trackEvent("activate");
  }}>{armed?"Confirm discarding draft":"Burn draft"}</button>
 </div>
 {entries.length>0&&<ul>{entries.map((entry,i)=><li key={entry.id}><button type="button" className="button-outline" disabled={busy} onClick={()=>void open(entry)}>{entry.kind==="sealed"?"Unlock":"Read"} letter {i+1} · {entry.kind}</button></li>)}</ul>}
 {opened&&<section className="bench-label"><button type="button" className="button-outline" onClick={()=>setOpened(undefined)}>Close letter</button><h3>To {opened.to||"—"}</h3><p>{opened.day} · {opened.mood}</p><p className="bench-preview">{opened.body}</p></section>}</>;
}
export const model:Model={initial:{vault:"[]"},fields:[],extra:Editor,autoSave:true,
 run(v){const rows=vault(v);return{metrics:[metric("Sealed letters",rows.filter(x=>x.kind==="sealed").length),metric("Plaintext letters",rows.filter(x=>x.kind==="plain").length)],caption:"Encrypted letters use AES-GCM with a passphrase-derived key. Backups contain sealed data and any plaintext copies you explicitly saved. Keep your passphrase separately."};}
};
