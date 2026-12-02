import { z } from "zod";

export const RequirementSchema = z
  .object({
    ruleId: z.string().max(40),
    months: z.number().int().min(1).max(12).optional(),
    days: z.number().int().min(1).max(90).optional(),
    entries: z.number().int().min(1).max(10).optional(),
    accommodation: z.enum(["hotel", "hosted", "none"]).optional(),
    amount: z.number().positive().max(1e12).optional(),
    currency: z.string().min(3).max(5).toLowerCase().optional(),
    accepted: z.array(z.enum(["cash", "stocks", "commodities", "crypto", "speculative"])).optional(),
  })
  .nullable()
  .optional();

export const BuildBody = z.object({
  fiat: z.string().min(3).max(5).toLowerCase(),
  purpose: z.enum(["visa", "bank", "rental", "loan", "other"]),
  disclosure: z.enum(["totals", "itemised"]),
  seasoningDays: z.union([z.literal(28), z.literal(60), z.literal(90), z.literal(184)]),
  labels: z.record(z.string(), z.string().max(60)).default({}),
  requirement: RequirementSchema,
  reviewerLanguage: z.enum(["en", "fr", "de", "es", "it", "nl", "pt"]).default("en"),
});

/** Public sample wallets for judge mode (picked from the Builder Kit's real wallets). */
export const SAMPLE_WALLETS: Record<string, { label: string; address: string }> = {
  saver: { label: "Saver: dollars, an S&P 500 fund and SOL", address: "E9LBfA9FkqXnNF86WqN4fQJmDNUEevJruvGUJ1tPDA8E" },
  investor: { label: "Investor: Tesla, Alphabet and Nvidia shares on Solana", address: "4gtnFprfzM2CRtRZeh8BuscNFTKvkvF4Cfzb1uneuAJs" },
  trader: { label: "Trader: SOL plus a long tail of memecoins", address: "6QJzieMYfp7yr3EdrePaQoG3Ghxs2wM98xSLRu8Xh56U" },
};
