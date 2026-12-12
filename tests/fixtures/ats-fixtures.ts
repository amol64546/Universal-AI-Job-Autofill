export const GREENHOUSE_FIXTURE_HTML = `
  <div id="grnhse_app">
    <h1 class="app-title">Senior Backend Engineer</h1>
    <span class="company-name">at Acme Cloud</span>
    <div id="content">We are looking for a Senior Backend Engineer with Node.js, TypeScript, and AWS experience.</div>
    <form id="application_form" action="https://boards.greenhouse.io/acme/jobs/123">
      <div class="field">
        <label for="first_name">Legal First Name *</label>
        <input id="first_name" name="job_application[first_name]" type="text" required />
      </div>
      <div class="field">
        <label for="last_name">Last Name *</label>
        <input id="last_name" name="job_application[last_name]" type="text" required />
      </div>
      <div class="field">
        <label for="email">Email *</label>
        <input id="email" name="job_application[email]" type="email" required />
      </div>
      <div class="field">
        <label for="phone">Phone</label>
        <input id="phone" name="job_application[phone]" type="tel" />
      </div>
      <div class="field">
        <label for="linkedin">LinkedIn Profile</label>
        <input id="linkedin" name="job_application[linkedin]" type="url" />
      </div>
      <div class="field">
        <label for="work_auth">Are you currently authorized to work?</label>
        <select id="work_auth" name="work_auth">
          <option value="">Select...</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </div>
      <div class="field">
        <label for="why_us">Why do you want to work with us?</label>
        <textarea id="why_us" name="why_us" required></textarea>
      </div>
      <input type="submit" id="submit_app" value="Submit Application" />
    </form>
  </div>
`;

export const WORKDAY_MULTISTEP_FIXTURE_HTML = `
  <div data-automation-id="workdayApplication">
    <div data-automation-id="progressBar" aria-valuetext="Step 2 of 4">Step 2 of 4: My Experience</div>
    <h2 data-automation-id="jobPostingHeader">Staff Software Engineer</h2>
    <div data-automation-id="jobPostingDescription">Build distributed systems in Go and Kubernetes.</div>
    <form>
      <div data-automation-id="formField-currentCompany">
        <label for="wd-company">Current Employer</label>
        <input id="wd-company" type="text" />
      </div>
      <div data-automation-id="formField-experience">
        <label for="wd-exp">Years of Experience</label>
        <input id="wd-exp" type="number" />
      </div>
      <fieldset>
        <legend>Willing to Relocate</legend>
        <label><input type="radio" name="relocate" value="Yes" /> Yes</label>
        <label><input type="radio" name="relocate" value="No" /> No</label>
      </fieldset>
      <label>
        <input type="checkbox" id="remote_ok" name="remote_ok" />
        Open to remote work
      </label>
      <button type="button" data-automation-id="bottom-navigation-next-button">Save and Continue</button>
    </form>
  </div>
`;

export const LEVER_FIXTURE_HTML = `
  <div class="posting-page">
    <div class="posting-headline">
      <h2>Frontend Platform Engineer</h2>
    </div>
    <form class="application-form" action="https://jobs.lever.co/example/apply">
      <label>Full Name <input name="name" type="text" required /></label>
      <label>Email <input name="email" type="email" required /></label>
      <label>GitHub URL <input name="urls[GitHub]" type="url" /></label>
      <label>Expected Salary <input name="salary" type="text" /></label>
    </form>
  </div>
`;
