import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Combobox } from "@/components/ui/combobox";

jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (k) => k }) }));

const Page = () => {
  const form = useForm({ defaultValues: { name: "", note: "", store: "", code: "", role: "" } });
  const item = (name, label, control) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          {control(field)}
        </FormItem>
      )}
    />
  );
  return (
    <Form {...form}>
      {item("name", "Nama kategori", (f) => (
        <Input {...f} maxLength={50} />
      ))}
      {item("note", "Deskripsi", (f) => (
        <Textarea {...f} />
      ))}
      {item("store", "Toko", ({ onChange }) => (
        <Combobox onChange={onChange} value="1" options={[{ value: "1", label: "Warung Pusat" }]} />
      ))}
      {item("code", "Kode", (f) => (
        <FormControl>
          <Input {...f} />
        </FormControl>
      ))}
      {item("role", "Jabatan", (f) => (
        <FormControl>
          <div>
            <svg />
            <Input {...f} />
          </div>
        </FormControl>
      ))}
      <Combobox options={[]} placeholder="Semua pemasok" />
      <Input id="di-luar" aria-label="Di luar" />
    </Form>
  );
};

test("a field without <FormControl> is still connected to its label", async () => {
  render(<Page />);
  await userEvent.click(screen.getByText("Nama kategori"));
  expect(document.activeElement).toBe(screen.getByLabelText("Nama kategori"));
  expect(screen.getByLabelText("Deskripsi").tagName).toBe("TEXTAREA");
  expect(screen.getByRole("combobox", { name: "Toko" }).textContent).toBe("Warung Pusat");
  expect(screen.getByRole("combobox", { name: "Semua pemasok" })).toBeTruthy();
  expect(screen.getAllByLabelText("Kode")).toHaveLength(1);
  expect(screen.getByLabelText("Jabatan").tagName).toBe("INPUT");
  expect(screen.getByLabelText("Di luar").id).toBe("di-luar");
});
