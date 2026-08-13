import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireDoctor } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { ConsultationForm } from "./ConsultationForm";

export const metadata: Metadata = { title: "Consultation — MrDocly" };
export const dynamic = "force-dynamic";

export default async function ConsultationPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireDoctor();
  const { id } = await params;

  const appointment = await db.appointment.findUnique({
    where: { id },
    include: { consultation: true },
  });

  if (!appointment || appointment.doctorId !== user.doctorId || !appointment.consultation) {
    notFound();
  }

  return <ConsultationForm appointment={appointment} consultation={appointment.consultation} />;
}
