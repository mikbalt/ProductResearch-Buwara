import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { cache } from "react";
import { imageUrl } from "@/lib/supabase/env";
import { serverSupabase } from "@/lib/supabase/server";
import type { Survey } from "@/lib/types";
import { SurveyForm } from "./survey-form";

const getSurvey = cache(async (slug: string) => {
  const supabase = await serverSupabase();
  const { data, error } = await supabase.rpc("get_survey", { p_slug: slug });
  if (error) throw new Error(error.message);
  return data as Survey | null;
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const survey = await getSurvey((await params).slug);
  return survey ? { title: survey.name, description: survey.description.slice(0, 160) } : {};
}

export default async function SurveyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const survey = await getSurvey(slug);
  if (!survey) notFound();

  return (
    <main className="narrow">
      <h1>{survey.name}</h1>
      {survey.images.length > 0 && (
        <div className="photos">
          {survey.images.map((path, index) => (
            <Image
              key={path}
              src={imageUrl(path)}
              alt={`${survey.name}, image ${index + 1}`}
              width={800}
              height={800}
              loading={index === 0 ? "eager" : "lazy"}
              unoptimized
            />
          ))}
        </div>
      )}
      <p className="prewrap">{survey.description}</p>
      {!survey.survey_open ? (
        <p className="notice" role="status">
          This survey is closed. Thank you for your interest.
        </p>
      ) : survey.questions.length === 0 ? (
        <p className="notice">The questions are not ready yet. Please check back soon.</p>
      ) : (
        <SurveyForm slug={slug} questions={survey.questions} />
      )}
    </main>
  );
}
