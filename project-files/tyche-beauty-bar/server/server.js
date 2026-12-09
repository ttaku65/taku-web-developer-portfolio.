import express from "express";
import Database from "better-sqlite3";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json({limit:"8mb"}));
app.use(express.static(path.join(__dirname,"..")));
const db = new Database(process.env.DB_PATH || path.join(__dirname,"tyche.sqlite"));
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS bookings (
 id TEXT PRIMARY KEY, client_name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL,
 instagram TEXT, appointment_date TEXT NOT NULL, appointment_time TEXT NOT NULL,
 items_json TEXT NOT NULL, total_grosz INTEGER NOT NULL, deposit_grosz INTEGER NOT NULL,
 notes TEXT, status TEXT NOT NULL DEFAULT 'pending_payment', payment_session TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_booking_per_slot
ON bookings(appointment_date,appointment_time)
WHERE status IN ('pending_payment','confirmed');
`);
const q = (sql,...args)=>db.prepare(sql).run(...args);
const one=(sql,...args)=>db.prepare(sql).get(...args);
const safeEqual=(a,b)=>{try{return crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b));}catch{return false}};
const sha=(o)=>crypto.createHash("sha384").update(JSON.stringify(o)).digest("hex");
const p24=(path)=>`https://${process.env.P24_ENV==="sandbox"?"sandbox.przelewy24.pl":"secure.przelewy24.pl"}/api/v1${path}`;
const p24Auth=()=> "Basic "+Buffer.from(`${process.env.P24_POS_ID}:${process.env.P24_REPORT_KEY}`).toString("base64");
const moneyGrosz=n=>Math.round(Number(n)*100);

async function sendEmail(to,subject,html){
 if(!process.env.RESEND_API_KEY || !process.env.FROM_EMAIL) return;
 const r=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":`Bearer ${process.env.RESEND_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({from:process.env.FROM_EMAIL,to:[to],subject,html})});
 if(!r.ok) console.error("Email provider error:",await r.text());
}
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function thankYouEmail(b){
 return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#211d19"><h1 style="font-family:Georgia,serif">Thank you for booking with TYCHE.</h1><p>Hello ${esc(b.client_name)},</p><p>Your 30 zł deposit has been received and your appointment is confirmed.</p><p><b>Date:</b> ${esc(b.appointment_date)}<br><b>Time:</b> ${esc(b.appointment_time)}<br><b>Services:</b> ${esc(JSON.parse(b.items_json).map(x=>x.service+" ("+x.price+" zł)").join(", "))}<br><b>Service total:</b> ${(b.total_grosz/100).toFixed(2)} zł<br><b>Deposit paid:</b> ${(b.deposit_grosz/100).toFixed(2)} zł<br><b>Balance at appointment:</b> ${((b.total_grosz-b.deposit_grosz)/100).toFixed(2)} zł</p><p>Your 30 zł deposit is non-refundable and is deducted from the service total. Please give at least 24 hours' notice to cancel or reschedule. Late arrival rules apply as stated on our website.</p><p>We look forward to seeing you.<br><b>TYCHE Beauty Bar · Lublin</b></p></div>`;
}
function ownerEmail(b){
 return `<h2>New confirmed TYCHE booking</h2><p>${esc(b.client_name)} · ${esc(b.email)} · ${esc(b.phone)}</p><p>${esc(b.appointment_date)} at ${esc(b.appointment_time)}</p><p>Total ${(b.total_grosz/100).toFixed(2)} PLN; deposit ${(b.deposit_grosz/100).toFixed(2)} PLN received.</p><pre>${esc(b.items_json)}</pre>`;
}

app.get("/api/health",(_req,res)=>res.json({ok:true,service:"TYCHE booking API"}));
app.post("/api/bookings",(req,res)=>{
 const b=req.body||{};
 if(!b.policyAccepted)return res.status(400).json({error:"Please accept the studio policies."});
 if(!b.clientName||!b.email||!b.phone||!b.date||!b.time||!Array.isArray(b.items)||!b.items.length)return res.status(400).json({error:"Please complete all required booking details."});
 if(!/^\d{4}-\d{2}-\d{2}$/.test(b.date)||!/^\d{2}:\d{2}/.test(b.time))return res.status(400).json({error:"Invalid appointment date or time."});
 if(!Number.isFinite(b.total)||b.total<30||b.total>2000)return res.status(400).json({error:"Invalid booking total."});
 const id="TYC-"+crypto.randomUUID().slice(0,8).toUpperCase();
 try{
  q(`INSERT INTO bookings(id,client_name,email,phone,instagram,appointment_date,appointment_time,items_json,total_grosz,deposit_grosz,notes)
  VALUES(?,?,?,?,?,?,?,?,?,?,?)`,id,b.clientName,b.email,b.phone,b.instagram||"",b.date,b.time,JSON.stringify(b.items),moneyGrosz(b.total),3000,b.notes||"");
  res.status(201).json({bookingId:id,status:"pending_payment"});
 }catch(e){if(String(e).includes("UNIQUE"))return res.status(409).json({error:"That time has just been requested by someone else. Please choose another slot."});console.error(e);res.status(500).json({error:"Could not save booking."});}
});

app.post("/api/payments/p24/create",async(req,res)=>{
 const booking=one("SELECT * FROM bookings WHERE id=? AND status='pending_payment'",req.body?.bookingId);
 if(!booking)return res.status(404).json({error:"Pending booking not found."});
 const required=["P24_POS_ID","P24_MERCHANT_ID","P24_CRC","P24_REPORT_KEY","PUBLIC_BASE_URL"];
 if(required.some(k=>!process.env[k]))return res.status(503).json({error:"Online payments are not configured yet. The studio must add its Przelewy24 merchant credentials."});
 const sessionId=booking.id+"-"+Date.now();
 const amount=booking.deposit_grosz;
 const sign=sha({sessionId,merchantId:Number(process.env.P24_MERCHANT_ID),amount,currency:"PLN",crc:process.env.P24_CRC});
 const body={merchantId:Number(process.env.P24_MERCHANT_ID),posId:Number(process.env.P24_POS_ID),sessionId,amount,currency:"PLN",description:"TYCHE Beauty Bar booking deposit",email:booking.email,country:"PL",language:"pl",urlReturn:`${process.env.PUBLIC_BASE_URL}/?payment=return&booking=${booking.id}`,urlStatus:`${process.env.PUBLIC_BASE_URL}/api/payments/p24/notify`,timeLimit:15,channel:8192,waitForResult:true,sign};
 try{
  const r=await fetch(p24("/transaction/register"),{method:"POST",headers:{Authorization:p24Auth(),"Content-Type":"application/json"},body:JSON.stringify(body)});
  const data=await r.json();if(!r.ok||!data.data?.token)throw new Error(data.error||"P24 transaction registration failed");
  q("UPDATE bookings SET payment_session=? WHERE id=?",sessionId,booking.id);
  res.json({checkoutUrl:`https://${process.env.P24_ENV==="sandbox"?"sandbox.przelewy24.pl":"secure.przelewy24.pl"}/trnRequest/${data.data.token}`});
 }catch(e){console.error(e);res.status(502).json({error:"Could not start secure BLIK checkout. Please try again or contact the studio."});}
});

app.post("/api/payments/p24/notify",async(req,res)=>{
 const n=req.body||{};
 const b=one("SELECT * FROM bookings WHERE payment_session=?",n.sessionId);
 if(!b)return res.status(404).send("Unknown session");
 const expected=sha({merchantId:Number(n.merchantId),posId:Number(n.posId),sessionId:n.sessionId,amount:Number(n.amount),originAmount:Number(n.originAmount),currency:n.currency,orderId:Number(n.orderId),methodId:Number(n.methodId),statement:n.statement,crc:process.env.P24_CRC});
 if(!safeEqual(expected,String(n.sign||"")))return res.status(400).send("Invalid notification signature");
 const verifySign=sha({sessionId:n.sessionId,orderId:Number(n.orderId),amount:Number(n.amount),currency:n.currency,crc:process.env.P24_CRC});
 const vr=await fetch(p24("/transaction/verify"),{method:"PUT",headers:{Authorization:p24Auth(),"Content-Type":"application/json"},body:JSON.stringify({merchantId:Number(n.merchantId),posId:Number(n.posId),sessionId:n.sessionId,amount:Number(n.amount),currency:n.currency,orderId:Number(n.orderId),sign:verifySign})});
 const verified=await vr.json();
 if(!vr.ok||verified.data?.status!=="success")return res.status(400).send("Payment verification failed");
 q("UPDATE bookings SET status='confirmed' WHERE id=? AND status!='confirmed'",b.id);
 const confirmed=one("SELECT * FROM bookings WHERE id=?",b.id);
 await Promise.all([sendEmail(confirmed.email,"Your TYCHE Beauty Bar appointment is confirmed",thankYouEmail(confirmed)),process.env.STUDIO_EMAIL?sendEmail(process.env.STUDIO_EMAIL,"New confirmed TYCHE booking",ownerEmail(confirmed)):Promise.resolve()]);
 res.status(200).send("OK");
});


app.post("/api/estimate-design",async(req,res)=>{
 const {imageData,service,length}=req.body||{};
 if(!process.env.OPENAI_API_KEY)return res.status(503).json({error:"The AI estimator is not activated yet. Please message the studio for a manual quote."});
 if(typeof imageData!=="string"||!/^data:image\/(jpeg|png|webp);base64,/.test(imageData)||imageData.length>8_000_000)return res.status(400).json({error:"Please upload a valid JPG, PNG or WebP image under 6 MB."});
 if(!["nails","overlay"].includes(service)|| (service==="nails"&&! ["Small / Medium","Long","Extra Long"].includes(length)))return res.status(400).json({error:"Please choose a valid service and nail length."});
 const base=service==="overlay"?50:({"Small / Medium":70,"Long":80,"Extra Long":90}[length]);
 try{
  const prompt=`You are estimating visible nail-art complexity for TYCHE Beauty Bar in Lublin. Return ONLY valid JSON with keys artDetails (integer 0 to 20), description (one concise sentence describing visible nail design), complexity ("simple", "moderate", or "intricate"), confidenceNote (one concise sentence noting image limitations). Count visible distinct nail-art details conservatively; plain colour, base coat and shape are not details. TYCHE charges 1 PLN per nail-art detail. Do not infer nail health or promise exact timing. The base service has already been selected by the client. If the photo is not clearly a nail inspiration image, set artDetails to 0 and say so in description.`;
  const response=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-4.1-mini",input:[{role:"user",content:[{type:"input_text",text:prompt},{type:"input_image",image_url:imageData,detail:"high"}]}]})});
  const data=await response.json();if(!response.ok)throw new Error(data.error?.message||"AI image analysis failed");
  const raw=(data.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==="output_text").map(x=>x.text).join("\n");
  const parsed=JSON.parse(raw.replace(/^```json\s*/i,"").replace(/```$/,""));
  const details=Math.max(0,Math.min(20,Math.round(Number(parsed.artDetails)||0)));
  res.json({serviceLabel:service==="overlay"?"Natural nail overlay":"Nail set · "+length,artDetails:details,estimatedTotal:base+details,description:String(parsed.description||"Design details detected from your inspiration photo.").slice(0,300),confidenceNote:String(parsed.confidenceNote||"Final price depends on the full design and your natural nails.").slice(0,240),complexity:["simple","moderate","intricate"].includes(parsed.complexity)?parsed.complexity:"moderate"});
 }catch(e){console.error("AI estimate error:",e);res.status(502).json({error:"We couldn't analyse that image right now. Please try another photo or contact the studio for a quote."});}
});

app.post("/api/chat",async(req,res)=>{
 const message=String(req.body?.message||"").slice(0,1500);
 if(!message)return res.status(400).json({error:"Message required"});
 if(!process.env.OPENAI_API_KEY)return res.json({reply:"I can help with TYCHE prices, services, deposits, booking steps and studio policies. Add the studio's AI key to enable more conversational answers."});
 try{
  const response=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{"Authorization":`Bearer ${process.env.OPENAI_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-4.1-mini",input:[{role:"system",content:"You are TYCHE Assistant, a warm concise booking concierge for TYCHE Beauty Bar in Lublin, Poland. Only use these confirmed facts: nail services Small/Medium 70 PLN, Long 80 PLN, Extra Long 90 PLN; natural nail overlay 50 PLN; toe service 50 PLN; nail art 1 PLN per detail; product removal 25 PLN; deposit 30 PLN, non-refundable and deducted from service total. At least 24 hours notice for cancellation/rescheduling; under 24 hours or no-show forfeits deposit; 15-minute grace period; after 15 minutes 25 PLN late fee may apply; after 30 minutes appointment may be cancelled/rescheduled. Never ask for or accept BLIK codes in chat. Do not invent availability or appointment durations. For bookings, direct clients to the website booking form; the studio confirms availability after payment verification."},{role:"user",content:message}]})});
  const data=await response.json();const textOut=(data.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==="output_text").map(x=>x.text).join("\n");
  res.json({reply:textOut||"Please use the booking form and the studio will help you."});
 }catch(e){console.error(e);res.status(502).json({error:"Assistant temporarily unavailable."});}
});
const port=process.env.PORT||3000;
app.listen(port,()=>console.log(`TYCHE server running on ${port}`));
