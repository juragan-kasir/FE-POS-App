import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { MessageCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { resolveConsultChannel } from "@/lib/consult-channel";
import { SUPPORT_WHATSAPP_NUMBER } from "@/lib/support-number";

// "Hubungi Juragan Kasir" on the lock screens (CON-3): WhatsApp when the number
// is configured, otherwise email. `topic` opens the message.
const SupportButton = ({ topic, size }) => {
  const { t } = useTranslation();
  const { href } = resolveConsultChannel({
    whatsappNumber: SUPPORT_WHATSAPP_NUMBER,
    message: t("support.message", { topic }),
    emailSubject: topic
  });
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonVariants({ size }), "gap-2")}>
      <MessageCircle size={16} aria-hidden="true" />
      {t("support.contact")}
    </a>
  );
};

SupportButton.propTypes = {
  topic: PropTypes.string.isRequired,
  size: PropTypes.string
};

export default SupportButton;
