import { redirect } from "next/navigation";

// Redirect the root URL to the Marathi-first login UI in Phase 1
export default function HomePage() {
  redirect("/login");
}
