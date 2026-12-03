import { index, layout, type RouteConfig, route } from "@react-router/dev/routes";

export default [
  index("features/onboarding/ui/welcome.tsx"),
  route("registro", "features/auth/ui/register.tsx"),
  route("entrar", "features/auth/ui/login.tsx"),
  route("consentimiento", "features/onboarding/ui/consent.tsx"),
  route("onboarding", "features/onboarding/ui/onboarding.tsx"),
  route("perfil", "features/onboarding/ui/profile-details.tsx"),
  route("salud", "features/onboarding/ui/health-screening.tsx"),
  layout("shared/ui/app-shell.tsx", [
    route("imc", "features/bmi/ui/bmi-screen.tsx"),
    route("plan", "features/plans/ui/plan-view.tsx", [
      route("ejercicio/:planExerciseId", "features/plans/ui/exercise-substitute.tsx"),
    ]),
    route("plan/nuevo", "features/plans/ui/plan-form.tsx"),
    route("plan/renovar", "features/plans/ui/renew-plan.tsx"),
    route("plan/ajustar", "features/plans/ui/adjust-plan.tsx"),
    route("progreso", "features/plans/ui/progress-view.tsx"),
    route("plan/libre", "features/plans/ui/free-session.tsx"),
    route("ejercicios/:slug", "features/exercises/ui/exercise-detail.tsx"),
    route("cuenta", "features/auth/ui/account.tsx"),
    route("ajustes", "features/onboarding/ui/settings.tsx"),
  ]),
  route("sesion/nueva", "features/sessions/ui/session-start.ts"),
  route("sesion/:id", "features/sessions/ui/session-view.tsx"),
  route("api/auth/*", "features/auth/ui/auth-handler.ts"),
] satisfies RouteConfig;
