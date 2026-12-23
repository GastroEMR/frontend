import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import dayjs from '../../../lib/dayjs';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { CustomButton, CustomLabel } from '../../../components/common';
import { RHFDatePicker, RHFInput } from '../../../components/common/rhf-wrappers';
import { useSnackbar } from '../../../hooks/use-snackbar';
import { describeApiError } from '../../../lib/api-error';
import { useLeadsRegisterCreate } from '../../../sdk/leads';
import { leadRegisterSchema, type LeadRegisterValues } from './lead-register-schema';
import {
  doneCheckSx,
  doneSx,
  nameRowSx,
  registerCardSx,
  registerHeadingSx,
  registerPageSx,
  registerSubtitleSx,
} from './lead-register-page-styles';

/**
 * Public lead registration — the clinic website's "get in touch" form,
 * `POST /api/leads/register/`. No sign-in and no navbar: the person filling
 * it in is a prospective patient, not a portal user. Submissions land in the
 * staff Leads inbox; the endpoint is throttled server-side against bots.
 */
export default function LeadRegisterPage() {
  const { showError, snackbar } = useSnackbar();
  const [submitted, setSubmitted] = useState(false);

  const registerMutation = useLeadsRegisterCreate();

  const { control, handleSubmit } = useForm<LeadRegisterValues>({
    resolver: zodResolver(leadRegisterSchema),
    defaultValues: { firstName: '', lastName: '', dob: '', phone: '', email: '' },
  });

  const submit = handleSubmit((values) => {
    registerMutation
      .mutateAsync({
        data: {
          first_name: values.firstName,
          last_name: values.lastName,
          // The picker stores a full ISO instant; the API takes a plain date.
          dob: dayjs(values.dob).format('YYYY-MM-DD'),
          phone: values.phone,
          email: values.email,
        },
      })
      .then(() => setSubmitted(true))
      .catch((error) =>
        showError(describeApiError(error, 'Could not send your details. Please try again.')),
      );
  });

  return (
    <Box sx={registerPageSx}>
      <Box sx={registerCardSx}>
        {submitted ? (
          <Box sx={doneSx}>
            <CheckIcon sx={doneCheckSx} />
            <Typography sx={registerHeadingSx}>Thank you!</Typography>
            <Typography sx={registerSubtitleSx}>
              We&apos;ve received your details. Our team will be in touch shortly to
              get you scheduled.
            </Typography>
          </Box>
        ) : (
          <>
            <Typography component="h1" sx={registerHeadingSx}>
              Register with GastroEMR
            </Typography>
            <Typography sx={registerSubtitleSx}>
              Tell us a little about yourself and our team will contact you to set up
              your first appointment.
            </Typography>

            <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={nameRowSx}>
                <Box>
                  <CustomLabel label="First Name" isRequired />
                  <RHFInput<LeadRegisterValues> name="firstName" control={control} placeholder="Enter first name" bgWhite />
                </Box>
                <Box>
                  <CustomLabel label="Last Name" isRequired />
                  <RHFInput<LeadRegisterValues> name="lastName" control={control} placeholder="Enter last name" bgWhite />
                </Box>
              </Box>

              <Box>
                <CustomLabel label="Date of Birth" isRequired />
                <RHFDatePicker<LeadRegisterValues> name="dob" control={control} maxDate={dayjs()} />
              </Box>

              <Box>
                <CustomLabel label="Phone Number" isRequired />
                <RHFInput<LeadRegisterValues> name="phone" control={control} placeholder="(701) 555-1234" phone bgWhite />
              </Box>

              <Box>
                <CustomLabel label="Email Address" isRequired />
                <RHFInput<LeadRegisterValues> name="email" control={control} placeholder="Enter email address" isEmail bgWhite />
              </Box>

              <CustomButton type="submit" disabled={registerMutation.isPending}>
                Register
              </CustomButton>
            </Box>
          </>
        )}
      </Box>

      {snackbar}
    </Box>
  );
}
