import { redirect } from "next/navigation";
export default async function FaqPage({searchParams}:{searchParams:Promise<{merchantId?:string}>}){const {merchantId}=await searchParams;redirect('/dashboard/settings'+(typeof merchantId==='string'?'?merchantId='+encodeURIComponent(merchantId):'')+'#faq');}
