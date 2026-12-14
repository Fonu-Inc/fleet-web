import {
  describe, expect, it,
} from "vitest";
import {
  companyNameMatches,
  indemnityCompanyNameMessage,
  indemnityNameMatches,
  indemnityNameMessage,
  indemnitySignerFor,
  normalizeCompanyName,
  personNameMatches,
} from "./companyName";

describe("companyNameMatches", () => {
  it.each([
    ["urilogicc", "urilogicc"],
    ["ACME LOGISTICS LTD", "Acme Logistics Ltd"],
    ["  acme   logistics, ltd. ", "Acme Logistics Ltd"],
    ["Societe Generale", "Société Générale"],
  ])("accepts %j for %j", (typed, company) => {
    expect(companyNameMatches(typed, company)).toBe(true);
  });

  it.each([
    ["urilogic", "urilogicc"],
    ["Acme Logistcs", "Acme Logistics"],
    ["Acme Logistics", "Acme Logistics Ltd"],
    ["Logistics Acme", "Acme Logistics"],
    ["", "Acme Logistics"],
  ])("refuses %j for %j", (typed, company) => {
    expect(companyNameMatches(typed, company)).toBe(false);
  });

  it("drops case, accents, punctuation and extra spaces only", () => {
    expect(normalizeCompanyName("  Nigéria  Breweries, Plc. ")).toBe("nigeria breweries plc");
  });

  it("names the exact company name in the message", () => {
    expect(indemnityCompanyNameMessage("urilogicc")).toContain("\"urilogicc\"");
  });
});

describe("personNameMatches", () => {
  it.each([
    ["john chukwuma adeyemi", "John Chukwuma Adeyemi"],
    ["  JOHN   Chukwuma  ADEYEMI ", "John Chukwuma Adeyemi"],
    ["Ade-Yemi O'Neil", "Ade Yemi ONeil"],
    ["Adebayo Oluwaseun", "Adébayo Olúwaseun"],
  ])("accepts %j for %j", (typed, fullName) => {
    expect(personNameMatches(typed, fullName)).toBe(true);
  });

  it.each([
    ["John Adeyemi", "John Chukwuma Adeyemi"],
    ["Adeyemi Chukwuma John", "John Chukwuma Adeyemi"],
    ["Jon Chukwuma Adeyemi", "John Chukwuma Adeyemi"],
    ["", "John Adeyemi"],
  ])("refuses %j for %j", (typed, fullName) => {
    expect(personNameMatches(typed, fullName)).toBe(false);
  });
});

describe("indemnity signer", () => {
  const names = {
    organizationName: "Acme Logistics Ltd",
    contactFullName: "John Chukwuma Adeyemi",
  };

  it("asks an owner operator for their full name", () => {
    const signer = indemnitySignerFor("owner_operator", names);
    expect(indemnityNameMatches("john chukwuma adeyemi", signer)).toBe(true);
    expect(indemnityNameMatches("Acme Logistics Ltd", signer)).toBe(false);
    expect(indemnityNameMessage(signer)).toBe("Full name on the indemnity form must be \"John Chukwuma Adeyemi\", exactly as on your application");
  });

  it("asks an enterprise for its company name", () => {
    const signer = indemnitySignerFor("enterprise", names);
    expect(indemnityNameMatches("acme logistics ltd", signer)).toBe(true);
    expect(indemnityNameMatches("John Chukwuma Adeyemi", signer)).toBe(false);
    expect(indemnityNameMessage(signer)).toBe(indemnityCompanyNameMessage("Acme Logistics Ltd"));
  });
});
