const { expect, test } = require("@playwright/test");

const internalDestinations = [
	["Projects", "/#work"],
	["Resume", "/resume"],
	["Hobbies", "/hobbies"],
];

test("desktop navigation exposes the primary destinations and current section", async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/groundplane");
	const nav = page.getByRole("navigation", { name: "Site" });

	for (const [name, href] of internalDestinations) {
		await expect(nav.getByRole("link", { name })).toHaveAttribute("href", href);
	}
	await expect(nav.getByRole("link", { name: "Projects" })).toHaveAttribute("aria-current", "page");
	await expect(nav.getByRole("link", { name: "Notes (opens in a new tab)" })).toHaveAttribute(
		"href",
		"https://notes.junxiong.dev",
	);
	await expect(nav.getByRole("link", { name: "Contact", exact: true })).toHaveAttribute(
		"href",
		"/contact",
	);
	await expect(nav.getByRole("link", { name: "Archive", exact: true })).toBeHidden();
});

test("header content shares the page grid at desktop widths", async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/");
	const brand = await page.getByRole("link", { name: "Ong Jun Xiong — home" }).boundingBox();
	const eyebrow = await page.getByText("// JUNXIONG.DEV / SINGAPORE").boundingBox();
	expect(Math.abs(brand.x - eyebrow.x)).toBeLessThan(1);
});

test("header has deliberate vertical room at desktop and mobile widths", async ({ page }) => {
	for (const [width, expectedHeight] of [[390, 64], [1440, 72]]) {
		await page.setViewportSize({ width, height: 900 });
		await page.goto("/");
		const nav = await page.getByRole("navigation", { name: "Site" }).boundingBox();
		expect(nav.height).toBe(expectedHeight);
		const mainTop = await page.locator("main").evaluate((main) => parseFloat(getComputedStyle(main).paddingTop));
		expect(mainTop).toBe(expectedHeight);
		// The brand and controls sit on the bar's vertical centre, not its top edge.
		const brand = await page.getByRole("link", { name: "Ong Jun Xiong — home" }).boundingBox();
		const contact = await page.getByRole("navigation", { name: "Site" }).getByRole("link", { name: "Contact", exact: true }).boundingBox();
		for (const box of [brand, contact]) {
			expect(Math.abs(box.y + box.height / 2 - nav.height / 2)).toBeLessThan(1);
		}
	}
});

test("the header's controls fit on the narrowest phones", async ({ page }) => {
	for (const width of [320, 360, 390, 430]) {
		await page.setViewportSize({ width, height: 800 });
		await page.goto("/");
		const fits = await page.locator('nav[aria-label="Site"]').evaluate((nav) => {
			const vw = document.documentElement.clientWidth;
			return [...nav.querySelectorAll("a, button")]
				.map((el) => el.getBoundingClientRect())
				.filter((box) => box.width > 0)
				.every((box) => box.left >= 0 && box.right <= vw);
		});
		expect(fits, `header controls inside the window at ${width}`).toBe(true);
		await expect(page.getByRole("button", { name: "Open navigation menu" })).toBeVisible();
	}
});

test("hobbies content shares the header's left edge at every width", async ({ page }) => {
	// Each load builds its 3D scenes on software WebGL here; four workers share the machine.
	test.setTimeout(90_000);
	for (const width of [390, 768, 960, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.goto("/hobbies");
		const brand = await page.getByRole("link", { name: "Ong Jun Xiong — home" }).boundingBox();
		const title = await page.locator("main h1").boundingBox();
		expect(Math.abs(brand.x - title.x)).toBeLessThan(1);
	}
});

for (const theme of ["light", "dark"]) {
	test(`header touches a non-transparent root canvas in ${theme}`, async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.addInitScript((mode) => localStorage.setItem("junxiong-theme", mode), theme);
		await page.goto("/");
		const geometry = await page.getByRole("navigation", { name: "Site" }).evaluate((nav) => {
			const navBox = nav.getBoundingClientRect();
			const root = getComputedStyle(document.documentElement);
			return {
				navTop: navBox.top,
				rootBackground: root.backgroundColor,
				overscrollY: root.overscrollBehaviorY,
			};
		});
		expect(geometry.navTop).toBe(0);
		expect(geometry.rootBackground).not.toBe("rgba(0, 0, 0, 0)");
		expect(geometry.overscrollY).toBe("none");
	});
}

test("contact affordance opens the contact page", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("navigation", { name: "Site" }).getByRole("link", { name: "Contact", exact: true }).click();
	await expect(page).toHaveURL(/\/contact$/);
	await expect(page.getByRole("heading", { level: 1, name: "Contact" })).toBeVisible();
});

test("mobile menu is touch-sized and keyboard-dismissible", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/uipack");
	const nav = page.getByRole("navigation", { name: "Site" });
	const toggle = nav.getByRole("button", { name: "Open navigation menu" });

	await toggle.focus();
	await page.keyboard.press("Enter");
	await expect(nav.getByRole("link", { name: "Projects" })).toBeFocused();
	for (const name of ["Projects", "Hobbies", "Notes", "Archive", "Resume"]) {
		await expect(nav.getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
	}
	await expect(nav.getByText("Theme", { exact: true })).toBeVisible();
	await expect(nav.getByRole("button", { name: /Use (dark|light) theme/ })).toBeVisible();

	const undersized = await nav.locator("a:visible, button:visible").evaluateAll((controls) =>
		controls
			.map((control) => {
				const box = control.getBoundingClientRect();
				return { name: control.getAttribute("aria-label") || control.textContent.trim(), width: box.width, height: box.height };
			})
			// 43.9: the menu's entrance translate leaves sub-pixel rects mid-transition.
			.filter(({ width, height }) => width < 43.9 || height < 43.9),
	);
	expect(undersized).toEqual([]);

	await page.keyboard.press("Escape");
	await expect(nav.getByRole("button", { name: "Open navigation menu" })).toBeFocused();
	await expect(nav.locator("#navbar-menu")).toHaveCount(0);
});

test("mobile menu closes after an outside click", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/");
	const nav = page.getByRole("navigation", { name: "Site" });

	await nav.getByRole("button", { name: "Open navigation menu" }).click();
	await expect(nav.locator("#navbar-menu")).toBeVisible();
	await page.locator("main").click({ position: { x: 8, y: 120 } });
	await expect(nav.locator("#navbar-menu")).toHaveCount(0);
});

test("mobile route navigation closes the menu and preserves browser history", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/");
	const nav = page.getByRole("navigation", { name: "Site" });

	await nav.getByRole("button", { name: "Open navigation menu" }).click();
	await nav.getByRole("link", { name: "Hobbies" }).click();
	await expect(page).toHaveURL(/\/hobbies$/);
	await expect(nav.locator("#navbar-menu")).toHaveCount(0);
	await expect(nav.getByRole("button", { name: "Open navigation menu" })).toHaveAttribute("aria-expanded", "false");

	await page.goBack();
	await expect(page).toHaveURL(/\/$/);
	await expect(nav.getByRole("link", { name: "Ong Jun Xiong — home" })).toBeVisible();
});

for (const theme of ["light", "dark"]) {
	for (const width of [390, 768, 1440]) {
		test(`navigation fits and shows keyboard focus at ${width}px in ${theme}`, async ({ page }) => {
			await page.addInitScript((mode) => localStorage.setItem("junxiong-theme", mode), theme);
			await page.setViewportSize({ width, height: 844 });
			await page.goto("/");
			await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
			expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

			const nav = page.getByRole("navigation", { name: "Site" });
			if (width === 390) {
				await nav.getByRole("button", { name: "Open navigation menu" }).focus();
				await page.keyboard.press("Enter");
			}
			const projects = nav.getByRole("link", { name: "Projects" });
			await projects.focus();
			const focus = await projects.evaluate((link) => {
				const style = getComputedStyle(link);
				return { visible: link.matches(":focus-visible"), outline: style.outlineStyle, width: parseFloat(style.outlineWidth) };
			});
			expect(focus).toMatchObject({ visible: true, outline: "solid", width: 2 });
			if (process.env.NAV_SHOTS && width !== 768) {
				await page.screenshot({ path: `${process.env.NAV_SHOTS}/navigation-${width}-${theme}.png` });
			}
		});
	}
}

test("retired routes 404 instead of redirecting", async ({ request }) => {
	for (const path of ["/assets", "/skillpack", "/skill-eval-pack", "/jobforge"]) {
		const res = await request.get(path, { maxRedirects: 0 });
		expect(res.status(), path).toBe(404);
	}
});
