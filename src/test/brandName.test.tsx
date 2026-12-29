import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BrandText } from "@/components/BrandName";

describe("Finatix wordmark text", () => {
  it("keeps the copy intact and colours every Finatix mention like the logo", () => {
    const copy = "Contact Finatix. Finatix is an independent study provider.";
    const { container } = render(<p><BrandText text={copy} /></p>);

    expect(container.textContent).toBe(copy);
    expect(container.querySelectorAll(".text-primary")).toHaveLength(2);
    expect(container.querySelectorAll(".text-foreground")).toHaveLength(2);
    expect(container.querySelectorAll(".text-primary")[0]?.textContent).toBe("atix");
    expect(container.querySelectorAll(".text-foreground")[0]?.textContent).toBe("Fin");
  });
});
