/**
 * Phone OTP Adapter Interface
 * ---------------------------
 * MVP uses email/phone + password/PIN login for zero-cost local dev & pilot testing.
 * Plug in MSG91, Twilio, or Supabase Phone Auth here once SMS DLT registration is complete.
 */
export interface OtpProvider {
  sendOtp(phone: string, code: string): Promise<{ providerId: string }>;
  verifyOtp(phone: string, code: string): Promise<boolean>;
}

export const mockOtpProvider: OtpProvider = {
  async sendOtp(phone, code) {
    console.info(`[MockOtpProvider] OTP for ${phone}: ${code} (not sent via SMS)`);
    return { providerId: `mock-${Date.now()}` };
  },
  async verifyOtp(_phone, code) {
    return code === "123456";
  },
};
