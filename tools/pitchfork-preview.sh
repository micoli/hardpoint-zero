#!/bin/sh
set -e
pitchfork start "$1"
exec pitchfork wait "$1"
