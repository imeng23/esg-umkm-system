/*
  Backend ESG UMKM.
  Instal dependensi tanpa package.json:
  npm install express cors @supabase/supabase-js
  Jalankan: node app.js

  Isi SUPABASE_URL dan SUPABASE_PUBLISHABLE_KEY di bawah.
  Untuk produksi, aktifkan autentikasi dan kebijakan RLS per pengguna.
*/
const express = require("express");
const cors = require("cors");
const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = "https://PROJECT-ID.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_GANTI_DENGAN_KEY_ANDA";
const PORT = 3000;

const app = express();
app.use(cors());
app.use(express.json());

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

app.get("/api/health", (req,res)=>res.json({status:"ok",message:"ESG UMKM API aktif"}));

app.get("/api/transactions", async (req,res)=>{
  const {data,error}=await supabase.from("transactions").select("*").order("transaction_date",{ascending:true});
  if(error)return res.status(500).json({error:error.message});
  res.json(data);
});

app.post("/api/transactions", async (req,res)=>{
  const {transaction_date,type,category,description,amount}=req.body;
  if(!transaction_date||!["income","expense"].includes(type)||!category||!description||!Number.isFinite(Number(amount))||Number(amount)<=0)
    return res.status(400).json({error:"Data transaksi tidak lengkap atau tidak valid."});
  const {data,error}=await supabase.from("transactions").insert([{transaction_date,type,category,description,amount:Number(amount)}]).select().single();
  if(error)return res.status(500).json({error:error.message});
  res.status(201).json(data);
});

app.get("/api/journals", async (req,res)=>{
  const {data,error}=await supabase.from("journal_entries").select("*").order("entry_date",{ascending:true});
  if(error)return res.status(500).json({error:error.message});
  res.json(data);
});

app.get("/api/reports", async (req,res)=>{
  const {data,error}=await supabase.from("transactions").select("type,amount");
  if(error)return res.status(500).json({error:error.message});
  const income=data.filter(x=>x.type==="income").reduce((s,x)=>s+Number(x.amount),0);
  const expense=data.filter(x=>x.type==="expense").reduce((s,x)=>s+Number(x.amount),0);
  res.json({income,expense,net_profit:income-expense,cash_balance:income-expense});
});

app.get("/api/esg", async (req,res)=>{
  const {data,error}=await supabase.from("esg_scores").select("*").order("period",{ascending:true});
  if(error)return res.status(500).json({error:error.message});
  res.json(data);
});

app.get("/api/rewards", async (req,res)=>{
  const {data,error}=await supabase.from("reward_account").select("*").eq("id",1).maybeSingle();
  if(error)return res.status(500).json({error:error.message});
  res.json({balance:data?data.balance:0});
});

app.post("/api/rewards/redeem", async (req,res)=>{
  const points=Number(req.body.points);
  const method=req.body.method==="cashout"?"cashout":"voucher";
  if(!Number.isInteger(points)||points<=0)return res.status(400).json({error:"Jumlah poin harus bilangan bulat positif."});
  const {data:account,error:readError}=await supabase.from("reward_account").select("*").eq("id",1).single();
  if(readError)return res.status(500).json({error:readError.message});
  if(account.balance<points)return res.status(400).json({error:"Saldo poin tidak mencukupi."});
  const {error:updateError}=await supabase.from("reward_account").update({balance:account.balance-points}).eq("id",1);
  if(updateError)return res.status(500).json({error:updateError.message});
  const {data,error}=await supabase.from("reward_redemptions").insert([{points,method}]).select().single();
  if(error)return res.status(500).json({error:error.message});
  res.status(201).json({redemption:data,balance:account.balance-points});
});

app.use((err,req,res,next)=>{console.error(err);res.status(500).json({error:"Terjadi kesalahan pada server."})});
app.listen(PORT,()=>console.log(`ESG UMKM API berjalan di http://localhost:${PORT}`));
