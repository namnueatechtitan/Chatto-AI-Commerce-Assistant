import { StoreManagementPage } from "../../../components/store-management/store-management-page";
import { publicLineWebhookUrl } from "../../../lib/line-webhook-url";
export default function Page(){return <StoreManagementPage webhookPrefix={publicLineWebhookUrl(process.env.LINE_PUBLIC_WEBHOOK_URL)}/>;}
