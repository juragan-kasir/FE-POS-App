import React from "react";
import { render, screen, act } from "@testing-library/react";
import FaqChat from "@/components/organism/FaqChat";
import { FAQ_CHAT_OPEN } from "@/constants/help";

// The Support page's "Start chat" button had no handler. It now dispatches
// FAQ_CHAT_OPEN, which opens the globally mounted FAQ chat panel.

jest.mock("@/services/faq", () => ({ searchFaq: jest.fn(), askAi: jest.fn() }));

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

test("the open event shows the chat panel", () => {
  render(<FaqChat />);
  expect(screen.queryByText("component.faqChat.faqTitle")).toBeNull();
  act(() => {
    window.dispatchEvent(new Event(FAQ_CHAT_OPEN));
  });
  expect(screen.getByText("component.faqChat.faqTitle")).toBeTruthy();
});
