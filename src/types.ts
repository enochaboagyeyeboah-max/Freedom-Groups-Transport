export interface UploadedTicketFile {
  fileName: string;
  dataUrl: string;
}

export interface Booking {
  ticketNumber: string;
  name: string;
  phone: string;
  email: string;
  pickup: string;
  destination: string;
  luggages: number;
  seatTier: string;
  amountPaid: number;
  uniqueCode: string;
  createdAt: string;
  customUploadedFile: UploadedTicketFile | null;
}

export interface FeedbackItem {
  id: number;
  name: string;
  phone: string;
  message: string;
  date: string;
}

export interface GatewaySettings {
  paystackKey: string;
  smsSenderId: string;
}

export type ToastType = 'success' | 'warning' | 'error';

export interface ToastMessage {
  id: number;
  title: string;
  message: string;
  type: ToastType;
}

declare global {
  interface Window {
    PaystackPop?: {
      setup: (options: {
        key: string;
        email: string;
        amount: number;
        currency: string;
        ref: string;
        channels?: string[];
        metadata?: {
          custom_fields: Array<{
            display_name: string;
            variable_name: string;
            value: string | number;
          }>;
        };
        callback: (response: { reference: string }) => void;
        onClose: () => void;
      }) => {
        openIframe: () => void;
      };
    };
  }
}
