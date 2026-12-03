import { type ReactNode, useState } from "react";

import { equipmentLabel } from "~/content/exercises";
import { plansText } from "~/content/plans";
import { EQUIPMENT } from "~/features/exercises/domain/equipment";
import { Card, CardContent, CardHeader, CardTitle } from "~/shared/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "~/shared/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/shared/ui/select";
import type { PlanRequest } from "../domain/contract";

/**
 * Radix no siempre rellena su select oculto cuando el valor inicial viene del
 * loader. Este wrapper mantiene un input oculto propio para que el formulario
 * envíe el valor y el trigger muestre la selección.
 */
function PlanSelect({
  name,
  defaultValue,
  id,
  children,
}: {
  name: string;
  defaultValue: string;
  id: string;
  children: ReactNode;
}) {
  const [value, setValue] = useState(defaultValue);

  return (
    <div className="relative">
      <input type="hidden" name={name} value={value} />
      <Select value={value} onValueChange={setValue}>
        <SelectTrigger id={id} className="h-11 w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  );
}

export function PlanRequestFields({
  defaults,
  errors,
}: {
  defaults: PlanRequest;
  errors?: Record<string, string[] | undefined>;
}) {
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{plansText.fields.goal}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Field>
            <FieldLabel htmlFor="goal" className="sr-only">
              {plansText.fields.goal}
            </FieldLabel>
            <PlanSelect name="goal" defaultValue={defaults.goal} id="goal">
              {Object.entries(plansText.goals).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </PlanSelect>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {plansText.goalNotes.fat_loss}
            </p>
            <FieldError>{errors?.goal?.[0]}</FieldError>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{plansText.fields.level}</CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-3 sm:grid-cols-3">
            <Field>
              <FieldLabel htmlFor="level" className="sr-only">
                {plansText.fields.level}
              </FieldLabel>
              <PlanSelect name="level" defaultValue={defaults.level} id="level">
                {Object.entries(plansText.levels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </PlanSelect>
            </Field>

            <Field>
              <FieldLabel htmlFor="daysPerWeek">{plansText.fields.days}</FieldLabel>
              <PlanSelect
                name="daysPerWeek"
                defaultValue={String(defaults.daysPerWeek)}
                id="daysPerWeek"
              >
                {[2, 3, 4, 5].map((value) => (
                  <SelectItem key={value} value={String(value)}>
                    {value}
                  </SelectItem>
                ))}
              </PlanSelect>
            </Field>

            <Field>
              <FieldLabel htmlFor="sessionMinutes">{plansText.fields.minutes}</FieldLabel>
              <PlanSelect
                name="sessionMinutes"
                defaultValue={String(defaults.sessionMinutes)}
                id="sessionMinutes"
              >
                {[20, 30, 45, 60, 90].map((value) => (
                  <SelectItem key={value} value={String(value)}>
                    {value}
                  </SelectItem>
                ))}
              </PlanSelect>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{plansText.fields.place}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field>
            <FieldLabel htmlFor="place" className="sr-only">
              {plansText.fields.place}
            </FieldLabel>
            <PlanSelect name="place" defaultValue={defaults.place} id="place">
              {Object.entries(plansText.places).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </PlanSelect>
          </Field>

          <Field>
            <FieldLabel>{plansText.fields.equipment}</FieldLabel>
            <p className="text-xs text-muted-foreground">{plansText.equipmentHelp}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {EQUIPMENT.map((item) => (
                <label
                  key={item}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors has-checked:border-primary has-checked:bg-primary/5"
                >
                  <input
                    type="checkbox"
                    name="equipment"
                    value={item}
                    defaultChecked={defaults.equipment.includes(item)}
                    className="size-4 accent-primary"
                  />
                  {equipmentLabel(item)}
                </label>
              ))}
            </div>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{plansText.fields.mode}</CardTitle>
        </CardHeader>
        <CardContent>
          <Field>
            <FieldLabel className="sr-only">{plansText.fields.mode}</FieldLabel>
            <div className="grid gap-2">
              {Object.entries(plansText.modes).map(([value, label]) => (
                <label
                  key={value}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors has-checked:border-primary has-checked:bg-primary/5"
                >
                  <input
                    type="radio"
                    name="mode"
                    value={value}
                    defaultChecked={defaults.mode === value}
                    className="size-4 accent-primary"
                  />
                  {label}
                </label>
              ))}
            </div>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{plansText.limitationsLabel}</CardTitle>
        </CardHeader>
        <CardContent>
          <Field>
            <FieldLabel htmlFor="limitations" className="sr-only">
              {plansText.limitationsLabel}
            </FieldLabel>
            <textarea
              id="limitations"
              name="limitations"
              rows={3}
              maxLength={300}
              defaultValue={defaults.limitations}
              placeholder={plansText.limitationsPlaceholder}
              className="flex w-full rounded-lg border border-input bg-card px-3 py-2 text-base shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring"
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {plansText.limitationsHelp}
            </p>
            <FieldError>{errors?.limitations?.[0]}</FieldError>
          </Field>
        </CardContent>
      </Card>
    </>
  );
}
