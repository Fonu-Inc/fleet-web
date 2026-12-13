import {
  MessageCircle, MessageSquare, Phone, Smartphone,
} from "lucide-react";

/** The icon for a wallet charge's channel, or nothing for a top-up or an unknown one. */
export function ChannelIcon({ channel }: { channel: string | null }) {
  switch (channel) {
    case "call":
    case "voice":
      return <Phone className="h-4 w-4" />;
    case "sms":
      return <MessageSquare className="h-4 w-4" />;
    case "whatsapp":
      return <MessageCircle className="h-4 w-4" />;
    case "data_bundle":
      return <Smartphone className="h-4 w-4" />;
    default:
      return null;
  }
}
