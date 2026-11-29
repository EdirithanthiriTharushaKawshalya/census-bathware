import { ActionForm } from "@/components/ui/action-form";
import { register } from "./actions";

export function RegisterForm() {
  return (
    <>
      <h2>Create your trade account</h2>
      <p>
        Register your business and a Census administrator will contact you to
        review your application.
      </p>
      <ActionForm action={register} submit="Request an account" lockOnSuccess>
        <label>
          Full name
          <input
            name="full_name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={150}
          />
        </label>
        <label>
          Business / shop name
          <input
            name="shop_name"
            autoComplete="organization"
            required
            minLength={2}
            maxLength={200}
          />
        </label>
        <label>
          Phone
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            minLength={5}
            maxLength={40}
          />
        </label>
        <label>
          Business address
          <textarea
            name="address"
            autoComplete="street-address"
            required
            minLength={5}
            maxLength={1000}
          />
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
          />
        </label>
        <label>
          Password (at least 12 characters)
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={128}
          />
        </label>
      </ActionForm>
    </>
  );
}
