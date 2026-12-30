import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExperienceView } from "@/components/experience-view";
import { experiences } from "@/content/experiences";

export const dynamicParams = false;
export const generateStaticParams = () => experiences.map(({ slug }) => ({ slug }));

type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props["params"]) => {
  const { slug } = await params;
  return experiences.find((e) => e.slug === slug) ?? notFound();
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = await find(params);
  return { title: e.title, description: e.summary };
}

export default async function ExperiencePage({ params }: Props) {
  return <ExperienceView experience={await find(params)} />;
}
