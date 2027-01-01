/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Patchturn",
  /** Short, lower case. Used for cookies and file names. */
  slug: "patchturn",
  port: 5226,
  trialDays: 30,
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 5, storageMb: 3000, miles: 100 } } as Plan,
  plans: [
    { id: "town", name: "Town", monthly: 129, currency: "USD", stripePriceEnv: "STRIPE_PRICE_TOWN", limits: { members: 10, storageMb: 10000, miles: 250 } },
    { id: "township", name: "Large town", monthly: 249, currency: "USD", stripePriceEnv: "STRIPE_PRICE_LARGE_TOWN", limits: { members: 30, storageMb: 40000, miles: 1000 } },
  ] as Plan[],
  uploads: {
    maxMb: 20,
    /** Checked against the bytes of the file, not its name. */
    types: ["image/png", "image/jpeg", "image/webp"],
  },
};
