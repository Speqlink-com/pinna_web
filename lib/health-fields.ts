export type HealthField = {
  key: string;
  label: string;
  type?: string;
  options?: string[];
};
export const healthFields: Record<string, HealthField[]> = {
  medical: [
    {
      key: "recordType",
      label: "Record category",
      options: [
        "Medical history",
        "Personal profile",
        "Allergy",
        "Diagnosis / consultation",
        "Laboratory result",
        "Vaccination",
        "Emergency information",
        "Appointment",
      ],
    },
    {
      key: "name",
      label: "Name (optional)",
    },
    {
      key: "dateOfBirth",
      label: "Date of birth (optional)",
      type: "date",
    },
    {
      key: "sex",
      label: "Sex, only if relevant (optional)",
    },
    {
      key: "preferredLanguage",
      label: "Preferred language",
    },
    {
      key: "emergencyContact",
      label: "Emergency contact (optional)",
    },
    {
      key: "reportedDiagnosis",
      label: "Reported diagnosis (not verified)",
      type: "textarea",
    },
    {
      key: "medicalHistory",
      label: "Conditions, surgeries and relevant family history",
      type: "textarea",
    },
    {
      key: "allergySubstance",
      label: "Allergy substance / medicine",
    },
    {
      key: "allergyReaction",
      label: "Recorded reaction",
    },
    {
      key: "allergySeverity",
      label: "Recorded severity",
      options: ["Not recorded", "Mild", "Moderate", "Severe", "Unknown"],
    },
    {
      key: "bloodGroup",
      label:
        "Blood group copied from a clinical report (not verified by Pinnaa)",
    },
    {
      key: "facility",
      label: "Facility",
    },
    {
      key: "clinician",
      label: "Clinician / source",
    },
    {
      key: "testName",
      label: "Test name",
    },
    {
      key: "result",
      label: "Recorded result",
    },
    {
      key: "units",
      label: "Units",
    },
    {
      key: "referenceRange",
      label: "Reference range from the report",
    },
    {
      key: "vaccine",
      label: "Vaccine",
    },
    {
      key: "vaccineDose",
      label: "Recorded vaccine dose",
    },
    {
      key: "nextDoseDue",
      label: "Next dose date supplied by provider",
      type: "date",
    },
    {
      key: "appointmentAt",
      label: "Appointment time supplied by provider",
      type: "datetime-local",
    },
    {
      key: "appointmentPurpose",
      label: "Appointment purpose / preparation",
      type: "textarea",
    },
    {
      key: "prescriptionInstructions",
      label: "Prescription instructions copied from clinician",
      type: "textarea",
    },
    {
      key: "treatmentSchedule",
      label: "Treatment / review schedule supplied by clinician",
      type: "textarea",
    },
  ],
  medications: [
    {
      key: "medicationType",
      label: "Entry type",
      options: ["Medicine", "Supplement"],
    },
    {
      key: "medicineName",
      label: "Medicine / supplement name",
    },
    {
      key: "strength",
      label: "Strength and formulation",
    },
    {
      key: "prescribedDose",
      label: "Prescribed dose — copy exactly",
    },
    {
      key: "route",
      label: "Prescribed route",
    },
    {
      key: "frequency",
      label: "Prescribed frequency / intervals",
    },
    {
      key: "startDate",
      label: "Start date",
      type: "date",
    },
    {
      key: "endDate",
      label: "End date",
      type: "date",
    },
    {
      key: "prescriptionInstructions",
      label: "Instructions copied from the prescription",
      type: "textarea",
    },
    {
      key: "clinician",
      label: "Prescriber / recommending clinician",
    },
    {
      key: "facility",
      label: "Prescribing facility",
    },
    {
      key: "quantity",
      label: "Recorded supply (include units; no automatic stock deduction)",
    },
    {
      key: "refillDate",
      label: "Refill review date you choose",
      type: "date",
    },
    {
      key: "sideEffects",
      label: "Side effects you choose to record",
      type: "textarea",
    },
  ],
  cycle: [
    {
      key: "cycleStart",
      label: "Recorded cycle start",
      type: "date",
    },
    {
      key: "cycleEnd",
      label: "Recorded cycle end",
      type: "date",
    },
    {
      key: "flow",
      label: "Recorded flow",
      options: ["Light", "Moderate", "Heavy", "Spotting"],
    },
    {
      key: "symptoms",
      label: "Symptoms you choose to record",
      type: "textarea",
    },
    {
      key: "mood",
      label: "Optional mood journal — never inferred",
      type: "textarea",
    },
    {
      key: "energySleepStress",
      label: "Optional energy, sleep or stress notes",
      type: "textarea",
    },
    {
      key: "cycleCharacteristics",
      label: "Cycle length / variability you have observed",
    },
    {
      key: "relevantFactors",
      label: "Optional contraception, postpartum or other relevant factors",
      type: "textarea",
    },
    {
      key: "fertilityObservations",
      label: "Optional user-recorded test results / observations",
      type: "textarea",
    },
    {
      key: "ovulationObservationDate",
      label: "Ovulation observation date (reported, not confirmed)",
      type: "date",
    },
    {
      key: "ovulationObservationSource",
      label:
        "Source of ovulation observation (e.g. clinician note or test observation)",
    },
    {
      key: "clinicalConcerns",
      label: "Concerns to discuss with a clinician",
      type: "textarea",
    },
  ],
  pregnancy: [
    {
      key: "confirmationStatus",
      label: "Pregnancy confirmation as reported by you",
      options: [
        "Not confirmed",
        "Reported test result",
        "Reported clinician confirmation",
        "Pregnancy ended / updates paused",
      ],
    },
    {
      key: "lastMenstrualPeriod",
      label: "Last menstrual period (optional)",
      type: "date",
    },
    {
      key: "clinicianEstimatedDeliveryDate",
      label: "Estimated delivery date supplied by clinician (optional)",
      type: "date",
    },
    {
      key: "datingSource",
      label: "Source of pregnancy dates (e.g. clinician or ultrasound report)",
    },
    {
      key: "recordedGestationalAge",
      label: "Gestational age copied from clinical record",
    },
    {
      key: "pregnancyHistory",
      label: "Optional previous pregnancy history",
      type: "textarea",
    },
    {
      key: "facility",
      label: "ANC facility",
    },
    {
      key: "clinician",
      label: "Attending clinician",
    },
    {
      key: "appointmentAt",
      label: "ANC appointment date and time",
      type: "datetime-local",
    },
    {
      key: "attendance",
      label: "Recorded appointment attendance",
      options: ["Not confirmed", "Attended", "Cancelled", "Rescheduled"],
    },
    {
      key: "measurements",
      label: "Measurements copied from provider record (include units)",
      type: "textarea",
    },
    {
      key: "testResults",
      label: "Clinical test results you choose to record",
      type: "textarea",
    },
    {
      key: "ultrasoundReport",
      label: "Ultrasound report notes (no automated interpretation)",
      type: "textarea",
    },
    {
      key: "symptoms",
      label: "Symptoms / concerns and whether care was sought",
      type: "textarea",
    },
    {
      key: "treatmentSchedule",
      label: "Clinician-provided follow-up instructions",
      type: "textarea",
    },
    {
      key: "birthPreparation",
      label: "Facility, transport, emergency contact and birth-plan notes",
      type: "textarea",
    },
  ],
  family: [],
};
