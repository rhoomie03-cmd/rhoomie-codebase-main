import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, List, Mail, Section } from "@/components/LegalPage";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy Policy · Rhoomie",
  description: "What Rhoomie collects, why, who can see it, and how to see, correct or delete your data.",
};

// Written to fit India's Digital Personal Data Protection Act, 2023 and the DPDP Rules, 2025.
// Starting draft: have it reviewed by a lawyer before launch.
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <p>
          Rhoomie helps people in Indian cities find roommates and flats. This policy explains, in plain language, what
          personal data we collect, why we need it, who can see it, and the rights you have over it. Rhoomie is run by{" "}
          {LEGAL.company} (&ldquo;Rhoomie&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;), which is the Data Fiduciary for
          your personal data under the Digital Personal Data Protection Act, 2023 (&ldquo;DPDP Act&rdquo;).
        </p>
      }
    >
      <Section title="1. The short version">
        <List>
          <li>We collect what you give us to make and run your account and profile, and to keep members safe.</li>
          <li>Other members see your profile card (name, photos, age, neighbourhood, budget and bio), never your phone number, email or exact address.</li>
          <li>We don&apos;t sell your data, and we don&apos;t show you ads based on it.</li>
          <li>You can see, correct or delete your data. &ldquo;Delete account&rdquo; in Account settings removes it for good.</li>
          <li>Rhoomie is for people aged 18 and over.</li>
        </List>
      </Section>

      <Section title="2. What we collect">
        <p>We only collect what we need for the purposes in section 3.</p>
        <List>
          <li>
            <strong>Account details:</strong> your name, mobile number and password (stored only as a secure hash). If you
            sign in with Google, we receive your name, email address and Google profile picture from Google.
          </li>
          <li>
            <strong>Profile:</strong> age, gender, relationship status, occupation, city, whether you&apos;re looking for a room or a roommate,
            the neighbourhood you show others, a short bio, interests, and up to four photos.
          </li>
          <li>
            <strong>Lifestyle answers:</strong> your habits and preferences such as sleep schedule, food, guests,
            cleanliness, smoking, drinking and pets.
          </li>
          <li>
            <strong>Budget and area:</strong> your rent range, preferred neighbourhoods, move-in date and, if you&apos;re
            offering a place, its size.
          </li>
          <li>
            <strong>Activity:</strong> people you like, save, match with or block; messages you send in city chatrooms
            and in one-to-one chats; when you were last active.
          </li>
          <li>
            <strong>Selfie check (optional):</strong> if you choose to add one, a selfie we compare automatically with
            your profile photos to confirm they show you. The comparison uses facial features from the selfie and
            photos only for this check; we keep the result (match or no match) but not the selfie, which is never
            shown on your profile and is deleted right after the check.
          </li>
          <li>
            <strong>Reviews and messages to us:</strong> a review you choose to post, and anything you send through Help
            &amp; contact (your name, email, topic and message).
          </li>
          <li>
            <strong>Reports:</strong> when you report a member or message, the reason you give and what you reported.
            When someone reports you, the same.
          </li>
          <li>
            <strong>Technical and usage data:</strong> basic device and browser information, IP address, and which
            screens and features are used (for example &ldquo;profile step completed&rdquo;). Our analytics never
            include chat text, phone numbers or names.
          </li>
        </List>
        <p>
          We don&apos;t ask for and don&apos;t want sensitive information such as health, religion, caste, sexual
          orientation, financial account details or government ID numbers. Please don&apos;t put them in your profile or
          chats.
        </p>
      </Section>

      <Section title="3. Why we use it">
        <List>
          <li>To create your account, verify your mobile number with a one-time code, and let you log in.</li>
          <li>To show your profile to other members and suggest roommates, using your lifestyle answers, budget and areas to work out a match score.</li>
          <li>To run city chatrooms and one-to-one chats.</li>
          <li>To keep Rhoomie safe: review reports, remove content, and suspend or ban accounts that break our Terms.</li>
          <li>To understand which features work and fix problems, using usage data with no chat text, numbers or names.</li>
          <li>To meet legal obligations, such as responding to lawful requests from authorities.</li>
        </List>
        <p>
          We process your data based on the consent you give when you create your account and fill in your profile, and
          for the legitimate uses the DPDP Act allows, such as complying with law. You can withdraw consent at any time
          (see section 7). Some parts of Rhoomie can&apos;t work without certain data; for example, we can&apos;t show
          you matches without a profile.
        </p>
      </Section>

      <Section title="4. Who can see your data">
        <List>
          <li>
            <strong>Other members in your city</strong> can see your profile card once you go live: your name, photos, age, gender, relationship status, occupation, neighbourhood, budget, move-in month, bio, interests and,
            if you offer a place, its size. On your full profile they also see a match score and your answers to the
            lifestyle questions (for example &ldquo;Before 11 pm&rdquo; for sleep), with how closely each fits theirs.
            They see whether your phone number is confirmed (the Verified profile badge), never the number itself.
          </li>
          <li>
            <strong>Members of a city chatroom</strong> can see the messages you post there, with your name.
          </li>
          <li>
            <strong>Your matches</strong> can see the messages you send them in your one-to-one chat. You only share
            your phone number or address if you choose to type it in a chat.
          </li>
          <li>
            <strong>Our moderators</strong> (a small number of Rhoomie staff) can see reports and the reported content,
            and the account details needed to act on them.
          </li>
          <li>
            <strong>Nobody else</strong> at Rhoomie looks at your chats unless they&apos;re reported, or we&apos;re
            required to by law.
          </li>
        </List>
        <p>
          Your mobile number, email address, password, exact address and selfie are never shown to other members. When
          you save (bookmark) someone, they get a notification that you liked their profile.
        </p>
      </Section>

      <Section title="5. Service providers we use">
        <p>
          We use trusted companies (&ldquo;Data Processors&rdquo;) to run Rhoomie. They process data only on our
          instructions and under contracts that require them to keep it secure.
        </p>
        <List>
          <li>
            <strong>Supabase</strong>: database, login and photo storage. Holds your account, profile, photos, answers
            and messages.
          </li>
          <li>
            <strong>Cloudflare</strong>: hosting and network security. Handles every request to the website.
          </li>
          <li>
            <strong>Amazon Web Services</strong> (Mumbai region): compares your selfie with your profile photos if you
            choose the selfie check. AWS doesn&apos;t keep the images after the comparison.
          </li>
          <li>
            <strong>MSG91</strong>: sends the one-time codes to your mobile number by SMS.
          </li>
          <li>
            <strong>PostHog</strong> (EU hosting): product analytics on how features are used, without chat text, phone
            numbers or names.
          </li>
          <li>
            <strong>Google</strong>: only if you choose &ldquo;Continue with Google&rdquo; to sign in.
          </li>
        </List>
        <p>
          Some of these providers may store or process data outside India. We only transfer data to countries the
          Government of India has not restricted under the DPDP Act, and we require the same level of protection
          there.
        </p>
        <p>
          We don&apos;t sell your personal data. We share it with others only when the law requires it, for example
          with police or courts under a valid legal order, or to protect someone&apos;s safety.
        </p>
      </Section>

      <Section title="6. How long we keep it">
        <List>
          <li>We keep your data while your account is open.</li>
          <li>
            When you delete your account, we delete your login, profile, photos, lifestyle answers, budget and area
            preferences, likes, saves, matches, one-to-one chats, city chatroom messages and reports you filed straight
            away. Copies in our backups are removed when those backups expire, within 30 days.
          </li>
          <li>
            If an account is banned for breaking our Terms, we may keep a minimal record (such as the mobile number and the
            reason) for up to 6 months to stop the same person rejoining and to deal with any
            complaints.
          </li>
          <li>
            If an account has been inactive for 1 year, we will warn you at least 48 hours
            before deleting it, as the DPDP Rules require, unless you log in again.
          </li>
          <li>Where a law requires us to keep certain data for longer, we keep only that data, only for as long as required.</li>
        </List>
      </Section>

      <Section id="rights" title="7. Your rights">
        <p>Under the DPDP Act you can:</p>
        <List>
          <li>
            <strong>See your data:</strong> ask for a summary of the personal data we hold about you and who we&apos;ve
            shared it with.
          </li>
          <li>
            <strong>Correct and update it:</strong> most of it you can edit yourself in your profile at any time.
          </li>
          <li>
            <strong>Delete it:</strong> use <strong>Delete account</strong> in{" "}
            <Link href="/account" className="font-semibold text-teal hover:underline">
              Account settings
            </Link>
            . This removes your photos, profile, answers, matches, messages and login permanently, and can&apos;t be
            undone. You can also email us to ask for deletion.
          </li>
          <li>
            <strong>Withdraw consent:</strong> as easily as you gave it. Deleting your account withdraws it fully. This
            doesn&apos;t affect what we did before you withdrew it.
          </li>
          <li>
            <strong>Nominate someone:</strong> name a person who can exercise these rights for you if you die or become
            unable to.
          </li>
          <li>
            <strong>Raise a grievance:</strong> with us first (section 9), and then with the Data Protection Board of
            India if you&apos;re not satisfied.
          </li>
        </List>
        <p>
          To make a request, email <Mail to={LEGAL.privacyEmail} /> from the email linked to your account, or tell us the
          mobile number on your account. We may ask you to confirm it&apos;s you before acting. We respond within the
          time the law requires, and no later than 90 days.
        </p>
      </Section>

      <Section title="8. How we protect it">
        <p>
          Data is encrypted in transit (HTTPS) and at rest with our providers. Database rules mean members can only read
          what&apos;s meant for them: your private details are readable only by you, and profile photos are served
          through short-lived links rather than public addresses. Staff access is limited to what their job needs.
        </p>
        <p>
          No system is perfectly secure. If a personal data breach affects you, we will tell you and the Data Protection
          Board of India without delay, as the DPDP Act requires, along with what happened and what you can do.
        </p>
      </Section>

      <Section id="grievance" title="9. Contact and Grievance Officer">
        <p>For privacy questions and data requests: <Mail to={LEGAL.privacyEmail} /></p>
        <p>
          Grievance Officer: {LEGAL.grievanceName}, <Mail to={LEGAL.grievanceEmail} />
          <br />
          {LEGAL.company}, {LEGAL.address}
        </p>
        <p>
          We acknowledge grievances within 24 hours and resolve them within the time the
          law requires, and no later than 90 days. If you&apos;re not satisfied with our answer, you can complain to the
          Data Protection Board of India.
        </p>
      </Section>

      <Section title="10. Age">
        <p>
          Rhoomie is only for adults aged 18 and over. We don&apos;t knowingly collect data from children. If you believe a
          child has made an account, tell us and we will delete it.
        </p>
      </Section>

      <Section title="11. Changes to this policy">
        <p>
          If we change this policy in a way that matters, we&apos;ll tell you in the app before the change takes effect,
          and ask for your consent again where the law requires it. The date at the top shows when it last changed.
        </p>
        <p>
          See also our{" "}
          <Link href="/terms" className="font-semibold text-teal hover:underline">
            Terms of Service
          </Link>
          .
        </p>
      </Section>
    </LegalPage>
  );
}
