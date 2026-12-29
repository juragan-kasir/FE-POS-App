import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import Modal from "@/components/organism/modal";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));

const button = () => screen.getByRole("button", { name: "Ya" });
const show = (onConfirm) => {
  const onOpenChange = jest.fn();
  render(
    <Modal
      open
      title="Simpan?"
      confirmText="Ya"
      onConfirm={onConfirm}
      onOpenChange={onOpenChange}
    />
  );
  return onOpenChange;
};
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("a double click answers once, also while the dialog fades out", async () => {
  const save = jest.fn();
  const onOpenChange = show(save);
  fireEvent.click(button());
  fireEvent.click(button());
  await act(async () => {});
  fireEvent.click(button());
  await act(async () => {});
  expect(save).toHaveBeenCalledTimes(1);
  expect(onOpenChange).toHaveBeenCalledTimes(1);
});

test("a refused answer can be given again at once", async () => {
  const save = jest.fn(() => false);
  const onOpenChange = show(save);
  fireEvent.click(button());
  await act(async () => {});
  fireEvent.click(button());
  await act(async () => {});
  expect(save).toHaveBeenCalledTimes(2);
  expect(onOpenChange).not.toHaveBeenCalled();
});

test("the next question is answered normally", async () => {
  const save = jest.fn();
  show(save);
  fireEvent.click(button());
  await act(async () => {});
  act(() => jest.advanceTimersByTime(600));
  fireEvent.click(button());
  await act(async () => {});
  expect(save).toHaveBeenCalledTimes(2);
});

test("opened again right away, it can be answered right away", async () => {
  const save = jest.fn();
  const Host = ({ open }) => (
    <Modal open={open} title="Simpan?" confirmText="Ya" onConfirm={save} onOpenChange={() => {}} />
  );
  const { rerender } = render(<Host open />);
  fireEvent.click(button());
  await act(async () => {});
  rerender(<Host open={false} />);
  rerender(<Host open />);
  fireEvent.click(button());
  await act(async () => {});
  expect(save).toHaveBeenCalledTimes(2);
});
