import { data, Form, redirect, useActionData, useNavigation } from "react-router";
import { z } from "zod";

import { common } from "~/content/common";
import { plansText } from "~/content/plans";
import { requireReadyUser } from "~/features/onboarding";
import { Button } from "~/shared/ui/button";
import { FormError } from "~/shared/ui/form";
import { PageHeader } from "~/shared/ui/page-header";
import { Skeleton } from "~/shared/ui/skeleton";
import { generatePlanForUser } from "../data/generate-service";
import { type PlanRequest, planRequestSchema } from "../domain/contract";
import type { Route } from "./+types/plan-form";
import { PlanRequestFields } from "./plan-request-fields";

type ActionData = {
  fieldErrors: Record<string, string[] | undefined>;
  formError: string | null;
};

const DEFAULT_REQUEST: PlanRequest = {
  goal: "general_health",
  level: "beginner",
  daysPerWeek: 3,
  sessionMinutes: 45,
  place: "home",
  equipment: [],
  limitations: "",
  mode: "strict",
};

export function meta() {
  return [{ title: `${plansText.formTitle} · ${common.appName}` }];
}

export async function loader({ request }: Route.LoaderArgs) {
  await requireReadyUser(request, "/plan/nuevo");

  return null;
}

export async function action({ request }: Route.ActionArgs) {
  const { session } = await requireReadyUser(request, "/plan/nuevo");
  const formData = await request.formData();
  const parsed = planRequestSchema.safeParse({
    goal: formData.get("goal"),
    level: formData.get("level"),
    daysPerWeek: Number(formData.get("daysPerWeek")),
    sessionMinutes: Number(formData.get("sessionMinutes")),
    place: formData.get("place"),
    equipment: formData.getAll("equipment"),
    limitations: String(formData.get("limitations") ?? ""),
    mode: formData.get("mode"),
  });

  if (!parsed.success) {
    const payload: ActionData = {
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      formError: plansText.formError,
    };

    return data(payload, { status: 400 });
  }

  await generatePlanForUser(session.user.id, parsed.data);

  return redirect("/plan");
}

export default function PlanForm() {
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={common.appName}
        title={plansText.formTitle}
        description={plansText.formSubtitle}
      />

      <Form method="post" className="space-y-4" noValidate>
        <FormError message={actionData?.formError} />

        <PlanRequestFields defaults={DEFAULT_REQUEST} errors={actionData?.fieldErrors} />

        {isSubmitting ? (
          <div className="space-y-3" aria-hidden="true">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
          </div>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? plansText.generating : plansText.submit}
        </Button>
      </Form>
    </div>
  );
}
