import { Banknote, CreditCard, Wallet } from 'lucide-react'

export const METHOD = {
  wallet: { label: 'Wallet', icon: Wallet },
  cash: { label: 'Cash', icon: Banknote },
  stripe: { label: 'Card (Stripe)', icon: CreditCard },
}

export const PAYMENT_TYPE = {
  charging: 'Charging session',
  wallet_deposit: 'Wallet top-up',
}

export const TX_TYPE = {
  deposit: 'Top-up',
  charging_payment: 'Charging payment',
  refund: 'Refund',
  adjustment: 'Adjustment',
}

/** Where a refund goes, as told to the admin before confirming. */
export const refundDestination = (method) =>
  method === 'stripe' ? 'back to the driver’s card through Stripe' : 'to the driver’s in-app wallet'
