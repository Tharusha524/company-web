import { Link } from 'react-router'

/** "I agree that DIO Solutions may use these details to …, as described in the privacy policy." */
export function ConsentLabel({ to }: { to: string }) {
  return (
    <>
      I agree that DIO Solutions may use these details to {to}, as described in the{' '}
      <Link to="/privacy-policy" className="font-medium text-teal-300 underline underline-offset-2">
        privacy policy
      </Link>
      .
    </>
  )
}
