import { notFound } from "next/navigation";

import ExamDashboard from "@/features/exams/components/exam-dashboard";
import ExamList from "@/features/exams/components/exam-list";
import { getPublicExamData } from "@/features/exams/server/public-exam-service";

export default async function ExamPage({ slug }: { slug?: string }) {
    const { items, isAuthenticated } = await getPublicExamData({
        records: Boolean(slug),
    });
    if (slug && !items.some((exam) => exam.slug === slug)) notFound();
    if (!slug)
        return <ExamList exams={items} isAuthenticated={isAuthenticated} />;
    return (
        <ExamDashboard
            exams={items}
            isAuthenticated={isAuthenticated}
            initialSlug={slug}
        />
    );
}
