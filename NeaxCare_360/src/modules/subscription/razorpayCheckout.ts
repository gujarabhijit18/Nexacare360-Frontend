import {
  buildCheckoutOptions,
  type RazorpayCheckoutResult,
  type RazorpayOrderDetails,
} from './subscriptionPayment';

const DEFAULT_CHECKOUT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

interface RazorpayFailedEvent {
  error?: {
    description?: string;
    reason?: string;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: 'payment.failed', handler: (response: RazorpayFailedEvent) => void) => void;
}

interface RazorpayConstructor {
  new (options: {
    key: string;
    amount: string;
    currency: string;
    order_id: string;
    name: string;
    handler: (response: RazorpayCheckoutResult) => void;
    modal?: { ondismiss?: () => void };
  }): RazorpayInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

export function razorpayCheckoutScriptUrl(): string {
  const configured = import.meta.env.VITE_RAZORPAY_CHECKOUT_URL?.trim();
  if (!configured) return DEFAULT_CHECKOUT_URL;
  let parsed: URL;
  try {
    parsed = new URL(configured);
  } catch {
    throw new Error('VITE_RAZORPAY_CHECKOUT_URL is not a valid URL.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Razorpay checkout must be loaded over HTTPS.');
  }
  return parsed.toString();
}

export function razorpayMerchantName(): string {
  return import.meta.env.VITE_RAZORPAY_CHECKOUT_NAME?.trim() || 'NexaCare';
}

let checkoutLoader: Promise<RazorpayConstructor> | null = null;

export function loadRazorpayCheckout(): Promise<RazorpayConstructor> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout can only open in the browser.'));
  }
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (checkoutLoader) return checkoutLoader;

  checkoutLoader = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout="true"]');
    const script = existing ?? document.createElement('script');
    const finish = () => {
      if (window.Razorpay) resolve(window.Razorpay);
      else reject(new Error('Razorpay Checkout loaded without its payment API.'));
    };
    script.addEventListener('load', finish, { once: true });
    script.addEventListener('error', () => {
      checkoutLoader = null;
      reject(new Error('Could not load Razorpay Checkout. Check the checkout URL and try again.'));
    }, { once: true });
    if (!existing) {
      script.src = razorpayCheckoutScriptUrl();
      script.async = true;
      script.dataset.razorpayCheckout = 'true';
      document.body.appendChild(script);
    } else if (window.Razorpay) {
      finish();
    }
  });

  return checkoutLoader;
}

export async function openRazorpayCheckout(order: RazorpayOrderDetails): Promise<RazorpayCheckoutResult> {
  const Razorpay = await loadRazorpayCheckout();
  const options = buildCheckoutOptions(order, razorpayMerchantName());

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (action: () => void) => {
      if (settled) return;
      settled = true;
      action();
    };

    const checkout = new Razorpay({
      key: options.key,
      amount: options.amount,
      currency: options.currency,
      order_id: options.order_id,
      name: options.name,
      handler: (response) => finish(() => resolve(response)),
      modal: {
        ondismiss: () => finish(() => reject(new Error('Payment checkout was closed before completion.'))),
      },
    });

    checkout.on('payment.failed', (event) => {
      const description = event.error?.description?.trim() || event.error?.reason?.trim();
      finish(() => reject(new Error(description || 'Payment failed.')));
    });
    checkout.open();
  });
}
