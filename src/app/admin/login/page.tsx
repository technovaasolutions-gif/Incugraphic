import type { Metadata } from "next";
import { AdminLoginForm } from "@/components/AdminLoginForm";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default function LoginPage() {
  return <AdminLoginForm />;
}
