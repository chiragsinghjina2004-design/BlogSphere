import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";
import {
  changeCurrentAuthPassword,
  fetchCurrentAuthUser,
} from "../../services/authService";
import { isValidHttpUrl } from "../../utils/formatters";
import { focusFirstInvalidField } from "../../utils/a11y";
import Avatar from "../../components/common/Avatar";
import Button from "../../components/common/Button";
import EmptyState from "../../components/common/EmptyState";
import Icon from "../../components/common/Icon";
import Input from "../../components/common/Input";
import { FormPanelSkeleton } from "../../components/common/Skeleton";
import PageHeader from "../../components/common/PageHeader";
import Textarea from "../../components/common/Textarea";

function mapUserToFormState(authUser) {
  return {
    name: authUser?.name || "",
    email: authUser?.email || "",
    avatar: authUser?.avatar || "",
    bio: authUser?.bio || "",
    website: authUser?.website || "",
    twitter: authUser?.socialLinks?.twitter || "",
    github: authUser?.socialLinks?.github || "",
    linkedin: authUser?.socialLinks?.linkedin || "",
  };
}

function ProfilePage() {
  const { user, syncUser, updateProfile, logout } = useAuth();

  const [profile, setProfile] = useState(() => mapUserToFormState(user));
  const [loadedUser, setLoadedUser] = useState(() => user);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [errors, setErrors] = useState({});
  const [savedBanner, setSavedBanner] = useState("");
  const [apiError, setApiError] = useState("");

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordApiError, setPasswordApiError] = useState("");

  const loadProfile = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");

    try {
      const currentUser = await fetchCurrentAuthUser();
      setLoadedUser(currentUser);
      syncUser(currentUser);
      if (currentUser) {
        setProfile(mapUserToFormState(currentUser));
      }
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        logout();
        return;
      }
      setLoadError(error.message || "Unable to load your profile.");
    } finally {
      setIsLoading(false);
    }
  }, [syncUser, logout]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  function handleChange(field) {
    return (e) => {
      const value = e.target.value;
      setProfile((prev) => ({ ...prev, [field]: value }));
      if (errors[field]) {
        setErrors((prev) => ({ ...prev, [field]: "" }));
      }
      if (savedBanner) {
        setSavedBanner("");
      }
      if (apiError) {
        setApiError("");
      }
    };
  }

  function validateForm() {
    const nextErrors = {};
    const trimmedName = profile.name.trim();
    const trimmedAvatar = profile.avatar.trim();
    const trimmedBio = profile.bio.trim();
    const trimmedWebsite = profile.website.trim();
    const trimmedTwitter = profile.twitter.trim();
    const trimmedGithub = profile.github.trim();
    const trimmedLinkedin = profile.linkedin.trim();

    if (trimmedName.length < 2 || trimmedName.length > 80) {
      nextErrors.name = "Full name must be between 2 and 80 characters.";
    }
    if (trimmedAvatar.length > 500) {
      nextErrors.avatar = "Avatar URL cannot exceed 500 characters.";
    } else if (trimmedAvatar && !isValidHttpUrl(trimmedAvatar)) {
      nextErrors.avatar = "Avatar URL must be a valid HTTP or HTTPS URL.";
    }
    if (trimmedBio.length > 500) {
      nextErrors.bio = "Bio cannot exceed 500 characters.";
    }
    if (trimmedWebsite.length > 300) {
      nextErrors.website = "Website URL cannot exceed 300 characters.";
    } else if (trimmedWebsite && !isValidHttpUrl(trimmedWebsite)) {
      nextErrors.website = "Website must start with http:// or https://.";
    }
    if (trimmedTwitter.length > 300) {
      nextErrors.twitter = "X / Twitter link cannot exceed 300 characters.";
    }
    if (trimmedGithub.length > 300) {
      nextErrors.github = "GitHub URL cannot exceed 300 characters.";
    }
    if (trimmedLinkedin.length > 300) {
      nextErrors.linkedin = "LinkedIn URL cannot exceed 300 characters.";
    }

    return nextErrors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const nextErrors = validateForm();
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setSavedBanner("");
      setApiError("");
      focusFirstInvalidField([
        nextErrors.name ? "profile-name" : "",
        nextErrors.avatar ? "profile-avatar" : "",
        nextErrors.bio ? "profile-bio" : "",
        nextErrors.website ? "profile-website" : "",
        nextErrors.twitter ? "profile-twitter" : "",
        nextErrors.github ? "profile-github" : "",
        nextErrors.linkedin ? "profile-linkedin" : "",
      ]);
      return;
    }

    setIsSaving(true);
    setSavedBanner("");
    setApiError("");

    try {
      const result = await updateProfile({
        name: profile.name.trim(),
        avatar: profile.avatar.trim(),
        bio: profile.bio.trim(),
        website: profile.website.trim(),
        socialLinks: {
          twitter: profile.twitter.trim(),
          github: profile.github.trim(),
          linkedin: profile.linkedin.trim(),
        },
      });
      setLoadedUser(result.user);
      setProfile(mapUserToFormState(result.user));
      setSavedBanner(result.message || "Profile updated successfully.");
    } catch (error) {
      setApiError(error.message || "Could not update profile.");
    } finally {
      setIsSaving(false);
    }
  }

  function handlePasswordFieldChange(field) {
    return (e) => {
      const value = e.target.value;
      setPasswordForm((prev) => ({ ...prev, [field]: value }));
      if (passwordErrors[field]) {
        setPasswordErrors((prev) => ({ ...prev, [field]: "" }));
      }
      if (passwordSuccess) setPasswordSuccess("");
      if (passwordApiError) setPasswordApiError("");
    };
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    if (isChangingPassword) return;

    const nextErrors = {};
    const { currentPassword, newPassword, confirmPassword } = passwordForm;

    if (!currentPassword) {
      nextErrors.currentPassword = "Current password is required.";
    }
    if (!newPassword || newPassword.length < 8 || newPassword.length > 128) {
      nextErrors.newPassword =
        "New password must be between 8 and 128 characters.";
    } else if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      nextErrors.newPassword =
        "New password must include at least one letter and one number.";
    } else if (newPassword === currentPassword) {
      nextErrors.newPassword =
        "New password must be different from your current password.";
    }
    if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    setPasswordErrors(nextErrors);
    setPasswordSuccess("");
    setPasswordApiError("");
    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalidField([
        nextErrors.currentPassword ? "profile-current-password" : "",
        nextErrors.newPassword ? "profile-new-password" : "",
        nextErrors.confirmPassword ? "profile-confirm-password" : "",
      ]);
      return;
    }

    setIsChangingPassword(true);
    try {
      const result = await changeCurrentAuthPassword({
        currentPassword,
        newPassword,
      });
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setPasswordSuccess(result?.message || "Password updated successfully.");
    } catch (error) {
      if (
        error.status === 403 ||
        (error.status === 401 &&
          /token|authorization|expired|suspended/i.test(error.message || ""))
      ) {
        logout();
        return;
      }
      setPasswordApiError(error.message || "Could not update password.");
    } finally {
      setIsChangingPassword(false);
    }
  }

  const hasSocialLinks = Boolean(
    profile.twitter.trim() || profile.github.trim() || profile.linkedin.trim()
  );
  const profileSocialItems = [
    profile.website.trim()
      ? {
          key: "website",
          label: "Website",
          value: profile.website.trim(),
          href: isValidHttpUrl(profile.website.trim())
            ? profile.website.trim()
            : "",
        }
      : null,
    profile.twitter.trim()
      ? {
          key: "twitter",
          label: "X",
          value: profile.twitter.trim(),
          href: isValidHttpUrl(profile.twitter.trim())
            ? profile.twitter.trim()
            : "",
        }
      : null,
    profile.github.trim()
      ? {
          key: "github",
          label: "GitHub",
          value: profile.github.trim(),
          href: isValidHttpUrl(profile.github.trim())
            ? profile.github.trim()
            : "",
        }
      : null,
    profile.linkedin.trim()
      ? {
          key: "linkedin",
          label: "LinkedIn",
          value: profile.linkedin.trim(),
          href: isValidHttpUrl(profile.linkedin.trim())
            ? profile.linkedin.trim()
            : "",
        }
      : null,
  ].filter(Boolean);
  const isProfileMinimal =
    Boolean(loadedUser) &&
    !profile.bio.trim() &&
    !profile.website.trim() &&
    !profile.avatar.trim() &&
    !hasSocialLinks;

  if (isLoading && !loadedUser) {
    return (
      <div>
        <PageHeader
          eyebrow="Account Settings"
          title="My Profile"
          subtitle="Manage your public author details and social links."
        />
        <FormPanelSkeleton rows={6} label="Loading your profile..." />
      </div>
    );
  }

  if (loadError) {
    return (
      <div>
        <PageHeader
          eyebrow="Account Settings"
          title="My Profile"
          subtitle="Manage your public author details and social links."
        />
        <div className="notice-banner notice-warning" role="alert">
          <span className="notice-banner-text">
            <Icon name="alertTriangle" size={18} strokeWidth={2} />
            <span>{loadError}</span>
          </span>
          <Button variant="secondary" size="sm" onClick={loadProfile}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (!loadedUser) {
    return (
      <div>
        <PageHeader
          eyebrow="Account Settings"
          title="My Profile"
          subtitle="Manage your public author details and social links."
        />
        <EmptyState
          title="Profile unavailable"
          message="We could not find profile details for the current session."
          action={
            <Button variant="secondary" onClick={loadProfile}>
              Reload Profile
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Account Settings"
        title="My Profile"
        subtitle="Manage your public author details and social links."
      />

      {isProfileMinimal && (
        <div
          className="notice-banner"
          style={{ marginBottom: "1.5rem" }}
          role="status"
        >
          <span className="notice-banner-text">
            <Icon name="info" size={18} strokeWidth={2} />
            <span>
              Your public bio, avatar, website, and social links are still empty.
              Add them below to personalize your author profile.
            </span>
          </span>
        </div>
      )}

      <div className="dashboard-panel">
        <div className="profile-identity">
          <Avatar src={profile.avatar} name={profile.name} size="lg" />
          <div className="profile-identity-body">
            <div className="profile-identity-heading">
              <h2 className="profile-identity-name">
                {profile.name || "BlogSphere Member"}
              </h2>
              {(loadedUser?.role || loadedUser?.status) && (
                <div className="profile-identity-badges">
                  {loadedUser?.role && (
                    <span className="badge badge-primary">{loadedUser.role}</span>
                  )}
                  {loadedUser?.status && (
                    <span
                      className={`badge ${
                        loadedUser.status === "active"
                          ? "badge-success"
                          : "badge-warning"
                      }`}
                    >
                      {loadedUser.status}
                    </span>
                  )}
                </div>
              )}
            </div>
            <p className="profile-identity-email">{profile.email}</p>
            <p className="profile-identity-bio">
              {profile.bio.trim() ||
                "No bio added yet. Share a short introduction below."}
            </p>
            {profileSocialItems.length > 0 && (
              <div className="profile-social-badges">
                {profileSocialItems.map((item) =>
                  item.href ? (
                    <a
                      key={item.key}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="badge badge-neutral badge--wrap profile-social-link"
                    >
                      <span className="profile-social-text">
                        <strong>{item.label}:</strong> {item.value}
                      </span>
                    </a>
                  ) : (
                    <span
                      key={item.key}
                      className="badge badge-neutral badge--wrap"
                    >
                      <span className="profile-social-text">
                        <strong>{item.label}:</strong> {item.value}
                      </span>
                    </span>
                  )
                )}
              </div>
            )}
          </div>
        </div>

        <div className="profile-section-header">
          <h2 className="panel-title">Public Profile Details</h2>
          <p className="profile-section-description">
            Update the author details displayed on your stories and public
            profile.
          </p>
        </div>

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          {apiError && (
            <div className="notice-banner notice-warning" role="alert">
              <span className="notice-banner-text">
                <Icon name="alertTriangle" size={18} strokeWidth={2} />
                <span>{apiError}</span>
              </span>
            </div>
          )}

          {savedBanner && (
            <div className="notice-banner notice-success" role="status">
              <span className="notice-banner-text">
                <Icon name="checkCircle" size={18} strokeWidth={2} />
                <span>{savedBanner}</span>
              </span>
            </div>
          )}

          <div className="profile-form-group">
            <h3 className="profile-form-group-title">Basic Information</h3>
            <div className="form-grid-2">
              <Input
                id="profile-name"
                label="Full Name"
                autoComplete="name"
                value={profile.name}
                onChange={handleChange("name")}
                error={errors.name}
                disabled={isSaving}
                required
              />
              <Input
                id="profile-email"
                label="Email Address"
                type="email"
                value={profile.email}
                disabled
                readOnly
                hint="Account email cannot be modified from profile settings."
              />
            </div>

            <Input
              id="profile-avatar"
              label="Avatar URL"
              type="url"
              autoComplete="url"
              placeholder="https://example.com/avatar.jpg"
              value={profile.avatar}
              onChange={handleChange("avatar")}
              error={errors.avatar}
              disabled={isSaving}
              hint="Leave blank to show your initials avatar."
            />

            <Textarea
              id="profile-bio"
              label="Short Bio"
              rows={4}
              placeholder="Tell readers a bit about yourself and what you write about..."
              value={profile.bio}
              onChange={handleChange("bio")}
              error={errors.bio}
              disabled={isSaving}
            />
          </div>

          <div className="profile-form-group profile-form-group--divided">
            <h3 className="profile-form-group-title">Website & Social Links</h3>
            <div className="form-grid-2">
              <Input
                id="profile-website"
                label="Website"
                type="url"
                autoComplete="url"
                placeholder="https://yourwebsite.com"
                value={profile.website}
                onChange={handleChange("website")}
                error={errors.website}
                disabled={isSaving}
              />
              <Input
                id="profile-twitter"
                label="X / Twitter Handle or URL"
                placeholder="@username or https://x.com/username"
                value={profile.twitter}
                onChange={handleChange("twitter")}
                error={errors.twitter}
                disabled={isSaving}
              />
            </div>

            <div className="form-grid-2">
              <Input
                id="profile-github"
                label="GitHub URL"
                type="url"
                placeholder="https://github.com/username"
                value={profile.github}
                onChange={handleChange("github")}
                error={errors.github}
                disabled={isSaving}
              />
              <Input
                id="profile-linkedin"
                label="LinkedIn URL"
                type="url"
                placeholder="https://linkedin.com/in/username"
                value={profile.linkedin}
                onChange={handleChange("linkedin")}
                error={errors.linkedin}
                disabled={isSaving}
              />
            </div>
          </div>

          <div className="profile-form-actions">
            <Button
              type="submit"
              variant="primary"
              disabled={isSaving}
              loading={isSaving}
              loadingText="Saving Profile..."
            >
              Save Profile Changes
            </Button>
          </div>
        </form>
      </div>

      <div className="dashboard-panel profile-security-panel">
        <div className="profile-section-header">
          <h2 className="panel-title">Change Password</h2>
          <p className="profile-section-description">
            Update your password with at least 8 characters including letters
            and numbers.
          </p>
        </div>

        <form className="form-stack" onSubmit={handlePasswordSubmit} noValidate>
          {passwordApiError && (
            <div className="notice-banner notice-warning" role="alert">
              <span className="notice-banner-text">
                <Icon name="alertTriangle" size={18} strokeWidth={2} />
                <span>{passwordApiError}</span>
              </span>
            </div>
          )}

          {passwordSuccess && (
            <div className="notice-banner notice-success" role="status">
              <span className="notice-banner-text">
                <Icon name="checkCircle" size={18} strokeWidth={2} />
                <span>{passwordSuccess}</span>
              </span>
            </div>
          )}

          <Input
            id="profile-current-password"
            label="Current Password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your current password"
            value={passwordForm.currentPassword}
            onChange={handlePasswordFieldChange("currentPassword")}
            error={passwordErrors.currentPassword}
            showPasswordToggle
            disabled={isChangingPassword}
            required
          />

          <div className="form-grid-2">
            <Input
              id="profile-new-password"
              label="New Password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters (letter + number)"
              value={passwordForm.newPassword}
              onChange={handlePasswordFieldChange("newPassword")}
              error={passwordErrors.newPassword}
              showPasswordToggle
              disabled={isChangingPassword}
              required
            />
            <Input
              id="profile-confirm-password"
              label="Confirm New Password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              value={passwordForm.confirmPassword}
              onChange={handlePasswordFieldChange("confirmPassword")}
              error={passwordErrors.confirmPassword}
              showPasswordToggle
              disabled={isChangingPassword}
              required
            />
          </div>

          <div className="profile-form-actions">
            <Button
              type="submit"
              variant="secondary"
              disabled={isChangingPassword}
              loading={isChangingPassword}
              loadingText="Updating Password..."
            >
              Update Password
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ProfilePage;
