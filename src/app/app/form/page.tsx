import { requireClient } from "@/lib/clientauth";
import FormCheckLoader from "@/components/FormCheckLoader";

export const instant = false;

export default async function FormPage() {
  await requireClient();
  return <FormCheckLoader />;
}
