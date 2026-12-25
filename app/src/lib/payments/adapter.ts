/**
 * Payment & Optional UPI AutoPay Adapter Interface
 * ------------------------------------------------
 * Phase 1 (current): Zero-fee Direct UPI + Cash logged & verified by staff/owner.
 * Phase 2 (future): Implement Razorpay / Cashfree Subscriptions for optional UPI AutoPay
 * after confirming gym merchant KYC & member opt-in during Gomti Nagar discovery.
 */
export interface CreateMandateInput {
  gymId: string;
  memberId: string;
  planName: string;
  amountPaise: number;
  intervalDays: number;
}

export interface PaymentGatewayAdapter {
  readonly providerName: string;
  readonly isConfigured: boolean;
  createRecurringMandate(input: CreateMandateInput): Promise<{ mandateId: string; authUrl: string }>;
}

export const unconfiguredAutoPayAdapter: PaymentGatewayAdapter = {
  providerName: "manual_direct_upi",
  isConfigured: false,
  async createRecurringMandate() {
    throw new Error(
      "UPI AutoPay gateway is not configured in the Lean Pilot MVP. Use Direct UPI or Cash, or plug in Razorpay/Cashfree after gym merchant KYC."
    );
  },
};
