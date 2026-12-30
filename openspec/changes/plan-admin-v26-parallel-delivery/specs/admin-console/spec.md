# Spec Delta

## Purpose

Provides the shared management interface and truthful operational summary within the existing Community dashboard.

## ADDED Requirements

### Requirement: One shared Admin shell
The Admin console SHALL use the existing dashboard sidebar across Admin, Discover, My research and Write, preserving existing navigation and account-menu behavior while matching the v26 visual layout and motion.

#### Scenario: Navigate between existing and Admin pages
- **WHEN** a signed-in user visits these pages at desktop or mobile width
- **THEN** the same sidebar controls and presentation are used and existing destinations still work

### Requirement: Mockup inventory distinguishes authority
The implementation inventory SHALL classify each v26 element as visual presentation, product behavior or mockup simulation; OpenSpec SHALL govern behavior, authorization, data and API contracts.

#### Scenario: Mockup script only changes the DOM
- **WHEN** an inventory item is backed only by mockup sample data or a local toast
- **THEN** it is marked simulation and is not accepted as a persisted product operation

### Requirement: Truthful operational overview
Overview SHALL show authoritative Wills, Maps, published Blog and review counts, recent activity and Muse activity state; a missing source SHALL produce an explicit unavailable state rather than invented values.

#### Scenario: Backend unavailable
- **WHEN** a count or Muse activity source cannot be read
- **THEN** the console shows unavailable or unknown, not a sample count or a working indicator

### Requirement: Accessible shared interaction components
Shared tooltips, drawers, dialogs, switches and toasts SHALL work by keyboard and pointer, keep focus and content within the viewport, and respect reduced motion.

#### Scenario: Mobile dialog
- **WHEN** a confirmation dialog opens at 360px width
- **THEN** it is operable without horizontal scrolling and focus returns to its trigger on close
