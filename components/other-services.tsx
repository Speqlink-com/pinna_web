"use client";

import Link from "next/link";
import { ArrowUpRight, Flag } from "lucide-react";
import { featuredServices } from "./service-launchpad";

export function OtherServices({
  preview = false,
  business = false,
}: {
  preview?: boolean;
  business?: boolean;
}) {
  const base = preview
    ? `/preview/${business ? "business" : "customer"}?section=`
    : "/dashboard/";
  return (
    <section className="pw-support-page other-services-page">
      <header>
        <span className="pw-eyebrow">MORE CONNECTIONS</span>
        <h1>Other services</h1>
        <p>Specialist support for your home, farm, family and business.</p>
      </header>
      <div className="other-services-grid">
        {featuredServices
          .filter(
            (s) =>
              ![
                "Hospital / clinic",
                "Pharmacy / chemist",
                "Agrovet",
                "Ambulance service",
              ].includes(s.category),
          )
          .map(({ category, name, detail, Icon }) => (
            <Link
              key={category}
              href={
                preview
                  ? `${base}discover&category=${encodeURIComponent(category)}`
                  : `${base}discover?category=${encodeURIComponent(category)}`
              }
            >
              <span className="other-service-symbol">
                <Icon size={27} />
              </span>
              <span>
                <strong>{name}</strong>
                <small>{detail}</small>
              </span>
              <ArrowUpRight size={19} />
            </Link>
          ))}
      </div>
      <Link className="report-center-callout" href={`${base}concerns`}>
        <Flag size={27} />
        <span>
          <strong>Report center</strong>
          <small>
            Report livestock, crop or human health concerns privately to Pinnaa
            admins.
          </small>
        </span>
        <ArrowUpRight size={20} />
      </Link>
    </section>
  );
}
