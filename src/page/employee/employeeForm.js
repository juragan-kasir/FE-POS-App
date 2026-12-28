import { z } from "zod";

const text = z.string().optional().or(z.literal(""));

// Name and login are enough to start working; everything else can be filled in
// later. The server asks for no more than this either.
export const employeeSchema = (t, { passwordRequired, messages }) => {
  const m = (key) => t(`${messages}.${key}`);
  return z.object({
    fullName: z.string().min(2, m("fullNameMin")),
    userName: z.string().min(1, m("userNameRequired")),
    email: z.string().email(m("emailInvalid")).or(z.literal("")),
    password: passwordRequired ? z.string().min(6, m("passwordMin")) : text,
    phoneNumber: z
      .string()
      .regex(/^\d+$/, m("phoneOnlyNumbers"))
      .min(8, m("phoneMinDigits"))
      .max(16, m("phoneMaxDigits"))
      .or(z.literal("")),
    placeOfBirth: text,
    address: text,
    gender: text,
    dateOfBirth: text,
    employeeId: text,
    departmentId: text,
    position: text,
    store: text,
    employmentType: text,
    contractDuration: text,
    endDate: text,
    shift: text,
    startDate: text,
    isActive: z.boolean().default(true),
    roleId: text,
    accessMenu: text,
    salaryType: z.enum(["daily", "monthly"]).default("monthly"),
    salaryAmount: z.coerce.number().min(0).optional(),
    overtimeRate: text
  });
};

export const REQUIRED_PROFILE = ["fullName"];

// Untouched optional fields are left out instead of sent as "".
export const withoutEmpty = (values) =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value !== ""));
