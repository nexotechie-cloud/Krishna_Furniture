"use strict";

// Keep keys stable: they are referenced by API authorization and the frontend.
const permissionCatalogue = [
  {
    name: "dashboard.view",
    display_name: "View Dashboard",
    module: "Dashboard",
  },
  {
    name: "dashboard.reports.export",
    display_name: "Export Dashboard Reports",
    module: "Dashboard",
  },
  ...[
    ["sofas", "Sofa Management"],
    ["mattresses", "Mattress Management"],
    ["pricing", "Pricing Management"],
    ["colors", "Color Master"],
    ["variants", "Variant Master"],
    ["qualities", "Quality Master"],
    ["sizes", "Size Master"],
    ["users", "User Master"],
    ["roles", "Role Master"],
    ["orders", "Orders"],
    ["production", "Production"],
    ["enquiries", "Enquiries"],
    ["customers", "Customers"],
    ["reviews", "Reviews"],
    ["attendance", "Attendance"]
  ].flatMap(([key, label]) => [
    { name: `pages.${key}`, display_name: `View ${label}`, module: label },
    {
      name: `pages.${key}.create`,
      display_name: `Create ${label}`,
      module: label,
    },
    { name: `pages.${key}.edit`, display_name: `Edit ${label}`, module: label },
    {
      name: `pages.${key}.delete`,
      display_name: `Delete ${label}`,
      module: label,
    },
  ]),
].map((permission) => ({ description: null, ...permission }));

module.exports = permissionCatalogue;
