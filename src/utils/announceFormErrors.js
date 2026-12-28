import { toast } from "sonner";

const firstMessage = (node) => {
  if (!node || typeof node !== "object") return null;
  if (typeof node.message === "string" && node.message) return node.message;
  for (const [key, child] of Object.entries(node)) {
    if (key === "ref") continue;
    const found = firstMessage(child);
    if (found) return found;
  }
  return null;
};

// For handleSubmit's second argument: a refused save says why and scrolls to
// it, because the message itself may be far below the button or in another tab.
export const announceFormErrors = (errors) => {
  const message = firstMessage(errors);
  if (!message) return;
  toast.error(message);
  setTimeout(() => {
    const shown = [...document.querySelectorAll("main .text-destructive")].find(
      (el) => el.textContent.trim() === message
    );
    shown?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, 50);
};
