# set $USER_POOL_ID, $USER_EMAIL, and $USER_PASSWORD before running this script

aws cognito-idp admin-create-user --user-pool-id $USER_POOL_ID --username $USER_EMAIL \
  --user-attributes Name=email,Value=$USER_EMAIL Name=email_verified,Value=true --message-action SUPPRESS
aws cognito-idp admin-set-user-password --user-pool-id $USER_POOL_ID --username $USER_EMAIL \
  --password $USER_PASSWORD --permanent
