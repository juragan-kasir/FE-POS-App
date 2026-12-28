import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { BookOpen, LifeBuoy, MessageCircle, Route } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { FAQ_CHAT_OPEN, GUIDE_OPEN } from "@/constants/help";
import { useTourStore } from "@/state/tour";

const say = (name) => window.dispatchEvent(new Event(name));

// Everything that explains the app, in one place. These used to be three
// round buttons floating over the last rows of every table.
export const useHelpItems = (role) => {
  const { t } = useTranslation();
  const { startTour } = useTourStore();
  const owner = role === "super_admin";
  return [
    { key: "faq", icon: MessageCircle, label: t("header.askHelp"), run: () => say(FAQ_CHAT_OPEN) },
    owner && {
      key: "guide",
      icon: BookOpen,
      label: t("guide.menu.guide"),
      run: () => say(GUIDE_OPEN)
    },
    owner && { key: "tour", icon: Route, label: t("guide.menu.tour"), run: () => startTour() }
  ].filter(Boolean);
};

const HelpMenu = ({ role }) => {
  const { t } = useTranslation();
  const items = useHelpItems(role);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-tour="header-tour"
          aria-label={t("header.help")}
          title={t("header.help")}
          className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground transition-colors">
          <LifeBuoy size={16} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {items.map(({ key, icon: Icon, label, run }) => (
          <DropdownMenuItem key={key} onSelect={run} className="gap-2 py-2">
            <Icon size={16} className="text-muted-foreground" />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

HelpMenu.propTypes = { role: PropTypes.string };

export default HelpMenu;
