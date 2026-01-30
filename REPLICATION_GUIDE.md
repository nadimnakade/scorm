# SCORM/H5P Wrapper Enhancement Prompt

**Objective:**
Enhance a SCORM 1.2 wrapper for H5P content to enforce strict navigation locking, interactive quiz states, and reliable LMS reporting.

## Context
- **Environment:** SCORM 1.2 LMS.
- **Content:** HTML5 wrapper loading H5P content via iframes.
- **Goal:** Prevent users from skipping content, force quiz interaction, and report accurate scores.

## Requirements Specification

### 1. Strict Navigation Locking
- **Global Lock:** The "Next/Weiter" button must be **Disabled** by default.
- **Unlock Conditions:**
  - **Standard Modules:** Enable after a mandatory **5-second countdown**.
  - **Quiz Modules:** Enable ONLY after the user has **Submitted** the answer AND a **Score** is detected.
  - **Presentation Modules:** Enable ONLY after the user reaches the **Last Slide** (e.g., Slide 8/8).
- **Sidebar Locking:**
  - Sidebar navigation must be **Sequential**.
  - Users cannot click on future modules until the previous module is marked as "Done".
  - Add a visual indicator (✓) for completed modules.

### 2. Interactive Quiz Button States
- **Default State:** The "Verify/Check" (Überprüfen) button inside H5P must be **Disabled (Gray/Unclickable)** immediately upon load.
- **Activation Logic:**
  - The button should **Enable** immediately when the user:
    - Selects a Radio Button or Checkbox.
    - Types into a Text Input.
    - Drops an item in a Drag & Drop zone.
- **Multi-Question Support:**
  - If multiple questions exist on one page, each "Verify" button must operate **Independently**.
  - Answering Question A should only unlock Button A, not Button B.

### 3. LMS & SCORM Integration
- **Completion Status:** Set `cmi.core.lesson_status` to `passed` ONLY when **ALL** modules are completed.
- **Score Reporting:**
  - Capture the raw score from the H5P Quiz module.
  - Report it to `cmi.core.score.raw`.
  - **Critical:** Do NOT overwrite an existing quiz score with "100" upon course completion. If a score exists, preserve it.

### 4. Technical Implementation Details
- **Technology:** Vanilla JavaScript (ES5 compatible recommended).
- **DOM Observation:**
  - Use `MutationObserver` to detect H5P content rendering (async).
  - Use `!important` in CSS/JS to override H5P's default button styles.
- **Iframe Handling:** Implement recursive scanning to find H5P content inside nested iframes.
- **Re-Validation:** On every slide change or interaction, re-evaluate the "Locked" state of the navigation buttons.

## Key Code Logic (Reference)

```javascript
// Example: Universal Quiz Hook
function installQuizHooks(){
  // 1. Find all "Verify" buttons
  // 2. Force them disabled via CSS
  // 3. Attach Click & Mutation listeners
  // 4. Unlock "Next" only when scored
}

// Example: Slide Detection
function detectSlides(doc){
  // Parse "X / Y" from footer
  // Lock if current < total
}
```
