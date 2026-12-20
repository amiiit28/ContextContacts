import {config} from "../config";
import { generateGeminiText } from "./gemini";
export interface ExtractedContext{metAt:string;promises:string[];tags:string[];followUpDate:string|null;summary:string}
function dateOnly(date:Date):string{return new Date(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate(),12)).toISOString()}
function addDays(date:Date,days:number):Date{const result=new Date(date);result.setDate(result.getDate()+days);return result}
function parseFollowUpDate(text:string,now:Date):string|null{
 const lower=text.toLowerCase();
 let match=lower.match(/\bday after tomorrow\b/);
 if(match)return dateOnly(addDays(now,2));
 if(/\btomorrow\b/.test(lower))return dateOnly(addDays(now,1));
 match=lower.match(/\bin\s+(\d{1,2})\s+(days?|weeks?)\b/);
 if(match)return dateOnly(addDays(now,Number(match[1])*(match[2].startsWith("week")?7:1)));
 if(/\bnext week\b/.test(lower))return dateOnly(addDays(now,7));
 const weekdays=["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];
 match=lower.match(/\b(?:next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
 if(match){const target=weekdays.indexOf(match[1]);return dateOnly(addDays(now,(target-now.getDay()+7)%7||7))}
 const months=["january","february","march","april","may","june","july","august","september","october","november","december"];
 match=lower.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/);
 if(!match)match=lower.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)(?:\s+(\d{4}))?\b/);
 if(match){
  const monthText=/^\d/.test(match[1])?match[2]:match[1];
  const day=Number(/^\d/.test(match[1])?match[1]:match[2]);
  const monthIndex=months.findIndex((month)=>month.startsWith(monthText.slice(0,3)));
  const explicitYear=Number(/^\d/.test(match[1])?match[3]:match[3]);
  let year=explicitYear||now.getFullYear();
  const date=new Date(year,monthIndex,day);
  if(date.getMonth()!==monthIndex||date.getDate()!==day)return null;
  if(!explicitYear&&date<new Date(now.getFullYear(),now.getMonth(),now.getDate()))year++;
  return dateOnly(new Date(year,monthIndex,day));
 }
 match=lower.match(/\b(?:on|by|for)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/);
 if(match){
  const day=Number(match[1]);
  for(let offset=0;offset<12;offset++){
   const month=now.getMonth()+offset;
   const year=now.getFullYear()+Math.floor(month/12);
   const candidate=new Date(year,month%12,day);
   if(candidate.getDate()===day&&candidate>=new Date(now.getFullYear(),now.getMonth(),now.getDate()))return dateOnly(candidate);
  }
 }
 return null;
}
export function extractContextRules(text:string,now=new Date()):ExtractedContext{const lower=text.toLowerCase();const met=text.match(/(?:met|met at|at)\s+([^.,]+)/i);const promises:string[]=[];(text.match(/(?:promised|need to|will)\s+([^.,]+)/gi)??[]).forEach(v=>promises.push(v.replace(/^(?:promised|need to|will)\s+/i,"").trim()));const tags:string[]=[];["meetup","tech","college","work","mentor","conference","coffee"].forEach(t=>{if(lower.includes(t))tags.push(t)});return{metAt:met?.[1]?.trim()??"",promises,tags,followUpDate:parseFollowUpDate(text,now),summary:text.slice(0,500)}}
export async function extractContext(text:string):Promise<ExtractedContext>{
 if(!config.geminiApiKey)return extractContextRules(text);
 const responseFormat={
  type:"text",
  mime_type:"application/json",
  schema:{
   type:"object",
   properties:{
    metAt:{type:"string"},
    promises:{type:"array",items:{type:"string"}},
    tags:{type:"array",items:{type:"string"}},
    followUpDate:{type:"string",description:"ISO date or empty string if no date is stated"},
    summary:{type:"string"}
   },
   required:["metAt","promises","tags","followUpDate","summary"]
  }
 };
 const response=await generateGeminiText(config.geminiExtractionModel,[{
  type:"text",
  text:`Extract the context from this transcript. Return metAt, promises, tags, followUpDate (ISO date or empty string if none), and a concise summary. Do not invent dates or promises.\n\nTranscript:\n${text}`
 }],responseFormat);
 const data=JSON.parse(response) as Partial<ExtractedContext>;
 return{
  metAt:typeof data.metAt==="string"?data.metAt:"",
  promises:Array.isArray(data.promises)?data.promises.filter((item):item is string=>typeof item==="string"):[],
  tags:Array.isArray(data.tags)?data.tags.filter((item):item is string=>typeof item==="string"):[],
  followUpDate:typeof data.followUpDate==="string"&&data.followUpDate?data.followUpDate:null,
  summary:typeof data.summary==="string"?data.summary:text.slice(0,500)
 };
}
