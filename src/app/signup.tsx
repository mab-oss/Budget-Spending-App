import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useCallback, useRef, useState, type Ref } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Loading } from '@/components/loading';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  PASSWORD_RULES,
  validateSignupForm,
  type SignupFieldErrors,
  type SignupFieldName,
} from '@/lib/signup';
import { useAuth } from '@/store/auth-context';

const webCursor =
  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as object) : undefined;

export default function SignUpScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { ready, currentUser, signup } = useAuth();

  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<SignupFieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const confirmPasswordRef = useRef<TextInputInstance>(null);
  const focusConfirmPassword = useCallback(() => {
    confirmPasswordRef.current?.focus();
  }, []);

  if (!ready) {
    return <Loading label="Loading BudgetQuest..." />;
  }

  if (currentUser) {
    return <Redirect href="/" />;
  }

  const clearFieldError = (field: SignupFieldName) => {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  };

  const handleSubmit = async () => {
    const nextErrors = validateSignupForm({
      fullName,
      dateOfBirth,
      email,
      password,
      confirmPassword,
    });
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      setNotice(null);
      return;
    }

    setBusy(true);
    setNotice(null);
    // Date of birth stays on the device: the backend does not store it.
    const result = await signup({ fullName, email, password });
    if (!result.ok) {
      setBusy(false);
      const message = result.error ?? 'Could not create your account.';
      const lower = message.toLowerCase();
      if (lower.includes('email')) {
        setErrors((prev) => ({ ...prev, email: message }));
      } else if (lower.includes('password')) {
        setErrors((prev) => ({ ...prev, password: message }));
      } else if (lower.includes('name')) {
        setErrors((prev) => ({ ...prev, fullName: message }));
      } else {
        setNotice(message);
      }
      return;
    }
    router.replace('/');
  };

  const inputStyle = (field: SignupFieldName) => [
    styles.input,
    {
      color: theme.text,
      backgroundColor: theme.backgroundElement,
      borderColor: errors[field] ? theme.danger : theme.border,
    },
  ];

  const renderError = (field: SignupFieldName) =>
    errors[field] ? (
      <ThemedText type="caption" style={{ color: theme.danger }}>
        {errors[field]}
      </ThemedText>
    ) : null;

  const renderSecretInput = (
    field: 'password' | 'confirmPassword',
    value: string,
    onChange: (text: string) => void,
    show: boolean,
    toggleShow: () => void,
    placeholder: string,
    returnKeyType: 'next' | 'done' = 'next',
    inputRef?: Ref<TextInputInstance>,
  ) => (
    <View>
      <View
        style={[
          styles.inputRow,
          {
            backgroundColor: theme.backgroundElement,
            borderColor: errors[field] ? theme.danger : theme.border,
          },
        ]}>
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={(text) => {
            onChange(text);
            clearFieldError(field);
          }}
          placeholder={placeholder}
          placeholderTextColor={theme.textSecondary}
          secureTextEntry={!show}
          autoComplete="new-password"
          style={[
            styles.input,
            styles.passwordInput,
            { color: theme.text, backgroundColor: 'transparent', borderColor: 'transparent' },
          ]}
          onSubmitEditing={
            field === 'password' ? focusConfirmPassword : handleSubmit
          }
          returnKeyType={returnKeyType}
          accessibilityLabel={field === 'password' ? 'Password' : 'Confirm password'}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={show ? 'Hide password' : 'Show password'}
          onPress={toggleShow}
          hitSlop={8}
          style={({ pressed }) => [styles.eye, webCursor, { opacity: pressed ? 0.6 : 1 }]}>
          <Ionicons
            name={show ? 'eye-off' : 'eye'}
            size={20}
            color={theme.textSecondary}
          />
        </Pressable>
      </View>
      {renderError(field)}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <View style={styles.inner}>
          <View style={styles.brand}>
            <View style={[styles.logo, { backgroundColor: theme.primary }]}>
              <Ionicons name="wallet" size={28} color={theme.primaryText} />
            </View>
            <ThemedText type="heading">Create your account</ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.center}>
              Start your BudgetQuest and keep your spending streak alive.
            </ThemedText>
          </View>

          <Card style={styles.form}>
            <View style={styles.field}>
              <ThemedText type="label" themeColor="textSecondary">
                Full name
              </ThemedText>
              <TextInput
                value={fullName}
                onChangeText={(text) => {
                  setFullName(text);
                  clearFieldError('fullName');
                }}
                placeholder="Alex Rivera"
                placeholderTextColor={theme.textSecondary}
                autoComplete="name"
                autoCapitalize="words"
                style={inputStyle('fullName')}
                accessibilityLabel="Full name"
              />
              {renderError('fullName')}
            </View>

            <View style={styles.field}>
              <ThemedText type="label" themeColor="textSecondary">
                Date of birth
              </ThemedText>
              <TextInput
                value={dateOfBirth}
                onChangeText={(text) => {
                  setDateOfBirth(text);
                  clearFieldError('dateOfBirth');
                }}
                placeholder="MM/DD/YYYY"
                placeholderTextColor={theme.textSecondary}
                keyboardType="numbers-and-punctuation"
                autoCapitalize="none"
                style={inputStyle('dateOfBirth')}
                accessibilityLabel="Date of birth"
              />
              {errors.dateOfBirth ? (
                renderError('dateOfBirth')
              ) : (
                <ThemedText type="caption" themeColor="textSecondary">
                  Format: MM/DD/YYYY
                </ThemedText>
              )}
            </View>

            <View style={styles.field}>
              <ThemedText type="label" themeColor="textSecondary">
                Email address
              </ThemedText>
              <TextInput
                value={email}
                onChangeText={(text) => {
                  setEmail(text);
                  clearFieldError('email');
                }}
                placeholder="you@example.com"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
                autoComplete="email"
                inputMode="email"
                style={inputStyle('email')}
                accessibilityLabel="Email address"
              />
              {renderError('email')}
            </View>

            <View style={styles.field}>
              <ThemedText type="label" themeColor="textSecondary">
                Password
              </ThemedText>
              {renderSecretInput(
                'password',
                password,
                setPassword,
                showPassword,
                () => setShowPassword((prev) => !prev),
                'Create a password',
                'next',
              )}
            </View>

            <View style={styles.requirements}>
              <ThemedText type="caption" themeColor="textSecondary">
                Password requirements:
              </ThemedText>
              {PASSWORD_RULES.map((rule) => {
                const met = rule.test(password);
                return (
                  <View key={rule.label} style={styles.ruleRow}>
                    <Ionicons
                      name={met ? 'checkmark-circle' : 'ellipse-outline'}
                      size={14}
                      color={met ? theme.success : theme.textSecondary}
                    />
                    <ThemedText
                      type="caption"
                      themeColor={met ? 'success' : 'textSecondary'}>
                      {rule.label}
                    </ThemedText>
                  </View>
                );
              })}
            </View>

            <View style={styles.field}>
              <ThemedText type="label" themeColor="textSecondary">
                Confirm password
              </ThemedText>
              {renderSecretInput(
                'confirmPassword',
                confirmPassword,
                setConfirmPassword,
                showConfirmPassword,
                () => setShowConfirmPassword((prev) => !prev),
                'Re-enter your password',
                'done',
                confirmPasswordRef,
              )}
            </View>

            {notice ? (
              <Card tone="danger" style={styles.notice}>
                <View style={styles.noticeRow}>
                  <Ionicons name="alert-circle" size={18} color={theme.danger} />
                  <ThemedText type="small" style={styles.grow}>
                    {notice}
                  </ThemedText>
                </View>
              </Card>
            ) : null}

            <Button
              title="Create account"
              onPress={handleSubmit}
              loading={busy}
              style={styles.submit}
            />
          </Card>

          <View style={styles.loginRow}>
            <ThemedText type="small" themeColor="textSecondary">
              Already have an account?
            </ThemedText>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push('/login')}
              style={({ pressed }) => [webCursor, { opacity: pressed ? 0.7 : 1 }]}>
              <ThemedText type="smallBold" style={{ color: theme.primary }}>
                Log in
              </ThemedText>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.six,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 460,
    gap: Spacing.three,
  },
  brand: {
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  logo: {
    width: 56,
    height: 56,
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    textAlign: 'center',
  },
  form: {
    gap: Spacing.three,
  },
  field: {
    gap: Spacing.one,
  },
  input: {
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 16,
    minHeight: 46,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.two,
  },
  passwordInput: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: Spacing.two,
  },
  eye: {
    padding: Spacing.one,
  },
  requirements: {
    gap: Spacing.half,
    backgroundColor: 'transparent',
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  notice: {
    padding: Spacing.two,
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.one,
  },
  grow: {
    flex: 1,
  },
  submit: {
    marginTop: Spacing.one,
  },
  loginRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
  },
});
