import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VehicleView } from "@/components/vehicle-view";
import { fleet } from "@/content/fleet";

export const dynamicParams = false;
export const generateStaticParams = () => fleet.map(({ slug }) => ({ slug }));

type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props["params"]) => {
  const { slug } = await params;
  return fleet.find((v) => v.slug === slug) ?? notFound();
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const v = await find(params);
  return { title: v.category, description: v.summary };
}

export default async function VehiclePage({ params }: Props) {
  return <VehicleView vehicle={await find(params)} />;
}
