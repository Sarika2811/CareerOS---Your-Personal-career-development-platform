"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { SKILLS } from "@/lib/data/catalog";
import { DISCOVER_SCENARIOS, computeInterestVector } from "@/lib/engines/direction";
import { saveProfileAndClaims } from "@/lib/db/repositories/careerosRepo";
import {
  FieldPanel,
  MonoLabel,
  PrimaryButton,
  SecondaryButton,
  useToast,
} from "@/components/ui/FieldAtlas";

const DRAFT_KEY = "careeros_intake_draft_v1";

export default function IntakeWizardPage() {
  const router = useRouter();
  const { pushToast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [name, setName] = useState("");
  const [degree, setDegree] = useState("BTech Computer Science");
  const [year, setYear] = useState("Year 1");
  const [institution, setInstitution] = useState("");
  const [subjectsText, setSubjectsText] = useState("Python basics, Problem Solving");
  const [claimedSkills, setClaimedSkills] = useState<string[]>([]);
  const [scenarioAnswers, setScenarioAnswers] = useState<Record<string, string>>({});
  const [hoursPerWeek, setHoursPerWeek] = useState(10);
  const [budget, setBudget] = useState<"free" | "low" | "flexible">("free");
  const [location, setLocation] = useState("Bengaluru / Remote");
  const [openToRelocation, setOpenToRelocation] = useState(true);
  const [targetDate, setTargetDate] = useState(() =>
    new Date(Date.now() + 120 * 86400000).toISOString().slice(0, 10)
  );
  const [errorMsg, setErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  // Restore autosaved draft
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d.name) setName(d.name);
      if (d.degree) setDegree(d.degree);
      if (d.year) setYear(d.year);
      if (d.institution) setInstitution(d.institution);
      if (d.subjectsText) setSubjectsText(d.subjectsText);
      if (Array.isArray(d.claimedSkills)) setClaimedSkills(d.claimedSkills);
      if (d.scenarioAnswers) setScenarioAnswers(d.scenarioAnswers);
      if (d.hoursPerWeek) setHoursPerWeek(d.hoursPerWeek);
      if (d.budget) setBudget(d.budget);
      if (d.location) setLocation(d.location);
      if (typeof d.openToRelocation === "boolean") setOpenToRelocation(d.openToRelocation);
      if (d.targetDate) setTargetDate(d.targetDate);
    } catch {
      // Ignore corrupt draft
    }
  }, []);

  // Autosave partial progress
  useEffect(() => {
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          name,
          degree,
          year,
          institution,
          subjectsText,
          claimedSkills,
          scenarioAnswers,
          hoursPerWeek,
          budget,
          location,
          openToRelocation,
          targetDate,
        })
      );
    } catch {
      // Ignore quota
    }
  }, [
    name,
    degree,
    year,
    institution,
    subjectsText,
    claimedSkills,
    scenarioAnswers,
    hoursPerWeek,
    budget,
    location,
    openToRelocation,
    targetDate,
  ]);

  const toggleSkill = (id: string) => {
    setClaimedSkills((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleNext = () => {
    setErrorMsg("");
    if (step === 1) {
      if (!degree.trim()) {
        setErrorMsg("Enter your current degree or track (e.g., BTech CSE, BCA, BSc CS).");
        return;
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    } else if (step === 3) {
      if (Object.keys(scenarioAnswers).length < 4) {
        setErrorMsg("Answer at least 4 scenario cards so we can build a meaningful direction signal.");
        return;
      }
      setStep(4);
    }
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (hoursPerWeek < 2 || hoursPerWeek > 50) {
      setErrorMsg("Weekly study hours must be between 2 and 50.");
      return;
    }
    if (!location.trim()) {
      setErrorMsg("Enter a city or Remote preference.");
      return;
    }

    setSaving(true);
    try {
      const interestsVector = computeInterestVector(scenarioAnswers);
      await saveProfileAndClaims(
        {
          id: "primary",
          name: name.trim() || "Student",
          degree: degree.trim(),
          year,
          institution: institution.trim() || undefined,
          subjectsEnjoyed: subjectsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          interestsVector,
          scenarioAnswers,
          constraints: {
            hoursPerWeek: Number(hoursPerWeek),
            budget,
            location: location.trim(),
            openToRelocation,
            targetDate,
          },
          createdAt: new Date().toISOString(),
          isSample: false,
        },
        claimedSkills
      );
      localStorage.removeItem(DRAFT_KEY);
      pushToast({
        tone: "success",
        title: "Intake recorded",
        detail: "Try a Taste Test or jump straight to your Direction Report.",
      });
      router.push("/discover");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-ink pb-4">
        <MonoLabel>Module 1 · Intake Wizard · Step {step} of 4</MonoLabel>
        <h1 className="mt-1 font-display text-3xl font-bold">Where are you starting from?</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Takes under 3 minutes. Your answers autosave locally and shape every roadmap and recommendation.
        </p>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className={`h-2 border border-ink ${
                s <= step ? "bg-vermilion" : "bg-paper-deep"
              }`}
            />
          ))}
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="border border-vermilion bg-paper-deep p-3 text-sm text-vermilion">
          {errorMsg}
        </div>
      )}

      {step === 1 && (
        <FieldPanel className="space-y-4 p-5">
          <h2 className="font-display text-xl font-bold">1. Academic background</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-semibold">First name or nickname (optional)</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Ananya"
                className="mt-1 min-h-[44px] w-full border border-ink bg-paper px-3"
              />
            </label>
            <label className="block text-sm">
              <span className="font-semibold">Degree / Program *</span>
              <input
                type="text"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                placeholder="BTech CSE / BCA / BSc IT"
                className="mt-1 min-h-[44px] w-full border border-ink bg-paper px-3"
              />
            </label>
            <label className="block text-sm">
              <span className="font-semibold">Current Year</span>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="mt-1 min-h-[44px] w-full border border-ink bg-paper px-3"
              >
                <option value="Year 1">Year 1</option>
                <option value="Year 2">Year 2</option>
                <option value="Year 3">Year 3</option>
                <option value="Year 4 / Final">Year 4 / Final</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-semibold">College / Institution (optional)</span>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Optional"
                className="mt-1 min-h-[44px] w-full border border-ink bg-paper px-3"
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-semibold">Subjects or topics you enjoyed (comma-separated)</span>
            <input
              type="text"
              value={subjectsText}
              onChange={(e) => setSubjectsText(e.target.value)}
              placeholder="Python, Math, Web Design, Databases"
              className="mt-1 min-h-[44px] w-full border border-ink bg-paper px-3"
            />
          </label>
        </FieldPanel>
      )}

      {step === 2 && (
        <FieldPanel className="space-y-4 p-5">
          <div>
            <h2 className="font-display text-xl font-bold">2. Existing skills (stored as L0 Claimed)</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Select anything you have touched before. Honest rule: claimed skills start at <strong>L0 Claimed</strong> (0% coverage) until you attach a learning note, checkpoint, or project proof.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {SKILLS.map((sk) => {
              const selected = claimedSkills.includes(sk.id);
              return (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => toggleSkill(sk.id)}
                  aria-pressed={selected}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 border px-3 py-1.5 text-xs font-medium ${
                    selected
                      ? "border-ink bg-ink text-paper"
                      : "border-ink bg-paper-deep text-ink hover:bg-paper"
                  }`}
                >
                  {selected && <Check className="h-3.5 w-3.5" />}
                  {sk.name}
                </button>
              );
            })}
          </div>
          <p className="font-mono text-xs text-ink-soft">
            Selected {claimedSkills.length} skill(s) as L0 Claimed. Zero is completely fine.
          </p>
        </FieldPanel>
      )}

      {step === 3 && (
        <FieldPanel className="space-y-5 p-5">
          <div>
            <h2 className="font-display text-xl font-bold">3. Eight work-style scenarios</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Pick the option that sounds closest to what you enjoy—not what sounds prestigious.
            </p>
          </div>
          <div className="space-y-5">
            {DISCOVER_SCENARIOS.map((sc, idx) => (
              <fieldset key={sc.id} className="border-b border-stone/40 pb-4 last:border-b-0">
                <legend className="text-sm font-semibold text-ink">
                  {idx + 1}. {sc.prompt}
                </legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {sc.options.map((opt) => {
                    const active = scenarioAnswers[sc.id] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setScenarioAnswers((prev) => ({ ...prev, [sc.id]: opt.id }))
                        }
                        aria-pressed={active}
                        className={`min-h-[44px] border p-2.5 text-left text-xs transition-colors ${
                          active
                            ? "border-ink bg-vermilion font-semibold text-paper shadow-hard-sm"
                            : "border-ink bg-paper hover:bg-paper-deep"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        </FieldPanel>
      )}

      {step === 4 && (
        <form onSubmit={handleFinish}>
          <FieldPanel className="space-y-4 p-5">
            <h2 className="font-display text-xl font-bold">4. Your real-world constraints</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="font-semibold">Realistic hours per week *</span>
                <input
                  type="number"
                  min={2}
                  max={50}
                  value={hoursPerWeek}
                  onChange={(e) => setHoursPerWeek(Number(e.target.value))}
                  className="mt-1 min-h-[44px] w-full border border-ink bg-paper px-3"
                />
                <span className="mt-1 block text-xs text-ink-soft">
                  Scheduler uses 80% ({Math.round(hoursPerWeek * 0.8)}h/wk) to leave college exam buffer.
                </span>
              </label>

              <label className="block text-sm">
                <span className="font-semibold">Learning budget</span>
                <select
                  value={budget}
                  onChange={(e) => setBudget(e.target.value as "free" | "low" | "flexible")}
                  className="mt-1 min-h-[44px] w-full border border-ink bg-paper px-3"
                >
                  <option value="free">Free resources only (₹0)</option>
                  <option value="low">Low budget (free + low-cost)</option>
                  <option value="flexible">Flexible</option>
                </select>
              </label>

              <label className="block text-sm">
                <span className="font-semibold">City / Location *</span>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="mt-1 min-h-[44px] w-full border border-ink bg-paper px-3"
                />
              </label>

              <label className="block text-sm">
                <span className="font-semibold">Target readiness date *</span>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="mt-1 min-h-[44px] w-full border border-ink bg-paper px-3"
                />
              </label>
            </div>

            <label className="flex min-h-[44px] items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={openToRelocation}
                onChange={(e) => setOpenToRelocation(e.target.checked)}
                className="h-4 w-4 accent-vermilion"
              />
              <span>Open to relocating for internships or placements</span>
            </label>

            <div className="flex justify-between pt-2">
              <SecondaryButton onClick={() => setStep(3)}>
                <ArrowLeft className="h-4 w-4" /> Back
              </SecondaryButton>
              <PrimaryButton type="submit" disabled={saving}>
                {saving ? "Saving to Ledger..." : "Save & Explore Directions"}
                <ArrowRight className="h-4 w-4" />
              </PrimaryButton>
            </div>
          </FieldPanel>
        </form>
      )}

      {step < 4 && (
        <div className="flex justify-between">
          <SecondaryButton
            onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)}
            disabled={step === 1}
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </SecondaryButton>
          <PrimaryButton onClick={handleNext}>
            Continue <ArrowRight className="h-4 w-4" />
          </PrimaryButton>
        </div>
      )}
    </div>
  );
}
