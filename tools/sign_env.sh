# 由打包流程 source：把 SIGNING_KEY（密码:base64 钥匙）变成 build.sh 要的三个变量，不打印内容
: "${SIGNING_KEY:?还没有在 GitHub 设置里添加 SIGNING_KEY}"
FOX_STOREPASS="${SIGNING_KEY%%:*}"
[ -z "${GITHUB_ACTIONS:-}" ] || echo "::add-mask::$FOX_STOREPASS"
FOX_KEYSTORE="$(mktemp)"
printf '%s' "${SIGNING_KEY#*:}" | tr -d '\r\n ' | base64 -d > "$FOX_KEYSTORE"
export FOX_KEYSTORE FOX_STOREPASS
FOX_ALIAS="$(LC_ALL=C keytool -list -keystore "$FOX_KEYSTORE" -storepass:env FOX_STOREPASS 2>/dev/null | grep PrivateKeyEntry | head -1 | sed 's/, .*//')"
export FOX_ALIAS
unset SIGNING_KEY
